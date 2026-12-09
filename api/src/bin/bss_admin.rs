use std::io::{self, BufRead, IsTerminal, Write};
use std::process::ExitCode;
use std::sync::Arc;

use bss_api::config::Config;
use bss_api::db;
use bss_api::entities::admin_users as admin_entity;
use bss_api::errors::AppError;
use bss_api::repositories::users as users_repo;
use bss_api::services::admin_users::{self, CreateAdminInput, UpdateAdminInput};
use bss_api::services::auth::ClientMeta;
use bss_api::utils::{env as env_util, phone};
use sea_orm::DatabaseConnection;
use serde::Serialize;
use uuid::Uuid;

const HELP_TEXT: &str = "\
bss-admin — BSS admin account management CLI

USAGE:
  bss-admin [GLOBAL OPTIONS] <COMMAND> [OPTIONS]

GLOBAL OPTIONS:
  --env-file <PATH>     Load environment from PATH (defaults to ENV_FILE / .env.dev / .env)
  --json                Output machine-readable JSON
  -h, --help            Print help information
  -V, --version         Print version information

COMMANDS:
  create (add)          Create an admin user (interactive when --phone omitted in TTY)
  promote               Promote an existing member user to admin
  list (ls)             List admin accounts
  update (set-role)     Update an admin's name or role
  disable (deactivate)  Deactivate an admin account and revoke sessions
  enable (activate)     Reactivate an admin account

EXAMPLES:
  bss-admin create --phone 09123456789 --name \"مدیر سیستم\" --role admin
  bss-admin create                                      # interactive prompt in TTY
  bss-admin promote --user-id <UUID> --role support --reason \"تیم پشتیبانی\"
  bss-admin list --role support --active
  bss-admin update --phone 09123456789 --role dispute_reviewer
  bss-admin disable --phone 09123456789 --reason \"پایان همکاری\"
  bss-admin enable --phone 09123456789
";

const CREATE_HELP: &str = "\
USAGE:
  bss-admin create [OPTIONS]

OPTIONS:
  -p, --phone <PHONE>   Iranian mobile number (09xxxxxxxxx)
  -n, --name <NAME>     Display name (2-60 chars)
  -r, --role <ROLE>     admin | support | dispute_reviewer [default: admin]
      --reason <TEXT>   Optional audit log reason
      --upsert          Update existing admin matching phone instead of failing
      --non-interactive Disable interactive prompt when --phone is omitted
";

const PROMOTE_HELP: &str = "\
USAGE:
  bss-admin promote (--user-id <UUID> | -p, --phone <PHONE>) [OPTIONS]

OPTIONS:
      --user-id <UUID>  Existing member user ID
  -p, --phone <PHONE>   Phone number of an existing member user
  -n, --name <NAME>     Optional admin display name (defaults to member display_name)
  -r, --role <ROLE>     admin | support | dispute_reviewer [default: admin]
      --reason <TEXT>   Optional audit log reason
";

const LIST_HELP: &str = "\
USAGE:
  bss-admin list [OPTIONS]

OPTIONS:
  -r, --role <ROLE>     Filter by role (admin | support | dispute_reviewer)
      --active          Show only active admins
      --inactive        Show only inactive admins
  -q, --query <TEXT>    Filter by name, phone digits, or UUID
      --limit <N>       Maximum rows to display [default: 50]
";

const UPDATE_HELP: &str = "\
USAGE:
  bss-admin update (--id <UUID> | -p, --phone <PHONE>) [OPTIONS]

OPTIONS:
      --id <UUID>       Admin ID
  -p, --phone <PHONE>   Admin phone number
  -n, --name <NAME>     New name (2-60 chars)
  -r, --role <ROLE>     New role (admin | support | dispute_reviewer)
      --reason <TEXT>   Optional audit log reason
";

const TOGGLE_HELP: &str = "\
USAGE:
  bss-admin <disable|enable> (--id <UUID> | -p, --phone <PHONE>) [OPTIONS]

OPTIONS:
      --id <UUID>       Admin ID
  -p, --phone <PHONE>   Admin phone number
      --reason <TEXT>   Optional audit log reason
";

#[derive(Debug, Clone, PartialEq, Eq)]
struct CliInvocation {
    env_file: Option<String>,
    json: bool,
    command: Command,
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Command {
    Help(&'static str),
    Version,
    Create {
        phone: Option<String>,
        name: Option<String>,
        role: Option<String>,
        reason: Option<String>,
        upsert: bool,
        non_interactive: bool,
    },
    Promote {
        user_id: Option<String>,
        phone: Option<String>,
        name: Option<String>,
        role: String,
        reason: Option<String>,
    },
    List {
        role: Option<String>,
        is_active: Option<bool>,
        query: Option<String>,
        limit: u64,
    },
    Update {
        id: Option<String>,
        phone: Option<String>,
        name: Option<String>,
        role: Option<String>,
        reason: Option<String>,
    },
    Toggle {
        enable: bool,
        id: Option<String>,
        phone: Option<String>,
        reason: Option<String>,
    },
}

#[derive(Debug, Serialize)]
struct AdminJsonRecord {
    id: Uuid,
    name: String,
    phone_masked: String,
    role: String,
    is_active: bool,
    created_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    action: Option<&'static str>,
}

fn to_json_record(model: &admin_entity::Model, action: Option<&'static str>) -> AdminJsonRecord {
    AdminJsonRecord {
        id: model.id,
        name: model.name.clone(),
        phone_masked: phone::mask(&model.phone),
        role: model.role.clone(),
        is_active: model.is_active,
        created_at: model.created_at.to_rfc3339(),
        action,
    }
}

#[derive(Debug)]
struct CliError {
    exit_code: u8,
    code: &'static str,
    message: String,
}

impl CliError {
    fn usage(message: impl Into<String>) -> Self {
        Self {
            exit_code: 2,
            code: "CLI_USAGE",
            message: message.into(),
        }
    }

    fn internal(message: impl Into<String>) -> Self {
        Self {
            exit_code: 1,
            code: "INTERNAL",
            message: message.into(),
        }
    }

    fn from_app(err: AppError) -> Self {
        let exit_code = match err {
            AppError::Internal => 1,
            _ => 2,
        };
        let code = err.code();
        let message = match &err {
            AppError::Conflict => {
                "عملیات با وضعیت فعلی حساب مدیر تداخل دارد (تکرار شماره یا آخرین مدیر کل فعال)."
                    .to_string()
            }
            AppError::NotFound => "حساب یا کاربر مورد نظر یافت نشد.".to_string(),
            AppError::Validation { details } => {
                if let (Some(field), Some(msg)) = (
                    details["fields"][0]["field"].as_str(),
                    details["fields"][0]["message"].as_str(),
                ) {
                    format!("{field}: {msg}")
                } else {
                    err.message().to_string()
                }
            }
            _ => err.message().to_string(),
        };
        Self {
            exit_code,
            code,
            message,
        }
    }
}

#[tokio::main]
async fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let parsed = match parse_args(&args) {
        Ok(inv) => inv,
        Err(err) => {
            eprintln!("error: {}", err.message);
            return ExitCode::from(err.exit_code);
        }
    };

    let json_output = parsed.json;
    match run(parsed).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            if json_output {
                let payload = serde_json::json!({
                    "error": {
                        "code": err.code,
                        "message": err.message,
                    }
                });
                eprintln!("{payload}");
            } else {
                eprintln!("error [{}]: {}", err.code, err.message);
            }
            ExitCode::from(err.exit_code)
        }
    }
}

async fn run(inv: CliInvocation) -> Result<(), CliError> {
    match inv.command {
        Command::Help(text) => {
            print!("{text}");
            return Ok(());
        }
        Command::Version => {
            println!("bss-admin {}", env!("CARGO_PKG_VERSION"));
            return Ok(());
        }
        _ => {}
    }

    env_util::load_env(inv.env_file.as_deref()).map_err(CliError::internal)?;
    let config = Arc::new(Config::from_env().map_err(|e| CliError::internal(e.to_string()))?);
    let conn = db::connect(&config)
        .await
        .map_err(|e| CliError::internal(format!("database connection failed: {e}")))?;
    let meta = ClientMeta {
        user_agent: Some("bss-admin-cli".to_string()),
        ip_hash: None,
    };

    match inv.command {
        Command::Create {
            phone,
            name,
            role,
            reason,
            upsert,
            non_interactive,
        } => {
            run_create(
                &conn,
                &meta,
                inv.json,
                phone,
                name,
                role,
                reason,
                upsert,
                non_interactive,
            )
            .await
        }
        Command::Promote {
            user_id,
            phone,
            name,
            role,
            reason,
        } => run_promote(&conn, &meta, inv.json, user_id, phone, name, role, reason).await,
        Command::List {
            role,
            is_active,
            query,
            limit,
        } => run_list(&conn, inv.json, role, is_active, query, limit).await,
        Command::Update {
            id,
            phone,
            name,
            role,
            reason,
        } => run_update(&conn, &meta, inv.json, id, phone, name, role, reason).await,
        Command::Toggle {
            enable,
            id,
            phone,
            reason,
        } => run_toggle(&conn, &meta, inv.json, enable, id, phone, reason).await,
        Command::Help(_) | Command::Version => unreachable!(),
    }
}

#[allow(clippy::too_many_arguments)]
async fn run_create(
    conn: &DatabaseConnection,
    meta: &ClientMeta,
    json_out: bool,
    phone_arg: Option<String>,
    name_arg: Option<String>,
    role_arg: Option<String>,
    reason_arg: Option<String>,
    upsert: bool,
    non_interactive: bool,
) -> Result<(), CliError> {
    let (phone_val, name_val, role_val, reason_val) = if phone_arg.is_some() {
        let role = role_arg.unwrap_or_else(|| admin_entity::ROLE_ADMIN.to_string());
        (phone_arg, name_arg, role, reason_arg)
    } else if !non_interactive && io::stdin().is_terminal() {
        prompt_create_admin(conn, name_arg, role_arg, reason_arg).await?
    } else {
        let env_phone = std::env::var("ADMIN_PHONE")
            .ok()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
            .ok_or_else(|| {
                CliError::usage("missing --phone (or ADMIN_PHONE in non-interactive mode)")
            })?;
        let env_name = name_arg.or_else(|| {
            std::env::var("ADMIN_NAME")
                .ok()
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty())
        });
        let env_role = role_arg
            .or_else(|| {
                std::env::var("ADMIN_ROLE")
                    .ok()
                    .map(|v| v.trim().to_string())
                    .filter(|v| !v.is_empty())
            })
            .unwrap_or_else(|| admin_entity::ROLE_ADMIN.to_string());
        (Some(env_phone), env_name, env_role, reason_arg)
    };

    let outcome = admin_users::create_admin(
        conn,
        None,
        CreateAdminInput {
            user_id: None,
            phone: phone_val,
            name: name_val,
            role: role_val,
            reason: reason_val,
            upsert,
        },
        meta,
    )
    .await
    .map_err(CliError::from_app)?;

    let action = if outcome.created {
        "created"
    } else {
        "updated"
    };
    if json_out {
        println!(
            "{}",
            serde_json::to_string_pretty(&to_json_record(&outcome.admin, Some(action)))
                .map_err(|e| CliError::internal(e.to_string()))?
        );
    } else {
        println!(
            "admin {action}: id={} phone={} name={} role={} active={}",
            outcome.admin.id,
            phone::mask(&outcome.admin.phone),
            outcome.admin.name,
            outcome.admin.role,
            outcome.admin.is_active
        );
    }
    Ok(())
}

async fn prompt_create_admin(
    conn: &DatabaseConnection,
    name_arg: Option<String>,
    role_arg: Option<String>,
    reason_arg: Option<String>,
) -> Result<(Option<String>, Option<String>, String, Option<String>), CliError> {
    let raw_phone = prompt_line("Phone (09xxxxxxxxx): ")?;
    let normalized = phone::normalize(&raw_phone)
        .ok_or_else(|| CliError::from_app(AppError::AuthInvalidPhone))?;

    let existing_user = users_repo::find_by_phone(conn, &normalized)
        .await
        .map_err(CliError::from_app)?;
    let default_name = name_arg
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            existing_user
                .as_ref()
                .and_then(|u| u.display_name.clone())
                .filter(|s| !s.trim().is_empty())
        })
        .unwrap_or_else(|| "Admin".to_string());

    let name_prompt = format!("Name [{default_name}]: ");
    let entered_name = prompt_line(&name_prompt)?;
    let final_name = if entered_name.trim().is_empty() {
        default_name
    } else {
        entered_name
    };

    let default_role = role_arg.unwrap_or_else(|| admin_entity::ROLE_ADMIN.to_string());
    let role_prompt = format!("Role (admin | support | dispute_reviewer) [{default_role}]: ");
    let entered_role = prompt_line(&role_prompt)?;
    let final_role = if entered_role.trim().is_empty() {
        default_role
    } else {
        entered_role.trim().to_ascii_lowercase()
    };
    admin_users::validate_admin_role(&final_role).map_err(CliError::from_app)?;

    let final_reason = match reason_arg {
        Some(r) => Some(r),
        None => {
            let r = prompt_line("Reason (optional): ")?;
            if r.trim().is_empty() {
                None
            } else {
                Some(r)
            }
        }
    };

    let confirm_prompt = format!(
        "Create admin {} ({}, role={})? [y/N]: ",
        phone::mask(&normalized),
        final_name.trim(),
        final_role
    );
    let confirm = prompt_line(&confirm_prompt)?;
    if !matches!(confirm.trim().to_ascii_lowercase().as_str(), "y" | "yes") {
        return Err(CliError::usage("aborted by user"));
    }

    Ok((Some(normalized), Some(final_name), final_role, final_reason))
}

fn prompt_line(prompt: &str) -> Result<String, CliError> {
    print!("{prompt}");
    io::stdout()
        .flush()
        .map_err(|e| CliError::internal(e.to_string()))?;
    let mut buf = String::new();
    io::stdin()
        .lock()
        .read_line(&mut buf)
        .map_err(|e| CliError::internal(e.to_string()))?;
    Ok(buf.trim_end_matches(['\r', '\n']).to_string())
}

#[allow(clippy::too_many_arguments)]
async fn run_promote(
    conn: &DatabaseConnection,
    meta: &ClientMeta,
    json_out: bool,
    user_id_arg: Option<String>,
    phone_arg: Option<String>,
    name_arg: Option<String>,
    role: String,
    reason: Option<String>,
) -> Result<(), CliError> {
    let user_id = match (user_id_arg, phone_arg) {
        (Some(_), Some(_)) => {
            return Err(CliError::usage(
                "pass either --user-id or --phone, not both",
            ))
        }
        (None, None) => {
            return Err(CliError::usage(
                "promote requires --user-id <UUID> or --phone <PHONE>",
            ))
        }
        (Some(raw_id), None) => {
            Uuid::parse_str(raw_id.trim()).map_err(|_| CliError::usage("invalid --user-id UUID"))?
        }
        (None, Some(raw_phone)) => {
            let normalized = phone::normalize(&raw_phone)
                .ok_or_else(|| CliError::from_app(AppError::AuthInvalidPhone))?;
            let user = users_repo::find_by_phone(conn, &normalized)
                .await
                .map_err(CliError::from_app)?
                .ok_or_else(|| {
                    CliError::usage(format!(
                        "no member user found for phone {}",
                        phone::mask(&normalized)
                    ))
                })?;
            user.id
        }
    };

    let outcome = admin_users::create_admin(
        conn,
        None,
        CreateAdminInput {
            user_id: Some(user_id),
            phone: None,
            name: name_arg,
            role,
            reason,
            upsert: false,
        },
        meta,
    )
    .await
    .map_err(CliError::from_app)?;

    if json_out {
        println!(
            "{}",
            serde_json::to_string_pretty(&to_json_record(&outcome.admin, Some("promoted")))
                .map_err(|e| CliError::internal(e.to_string()))?
        );
    } else {
        println!(
            "user promoted to admin: id={} phone={} name={} role={}",
            outcome.admin.id,
            phone::mask(&outcome.admin.phone),
            outcome.admin.name,
            outcome.admin.role
        );
    }
    Ok(())
}

async fn run_list(
    conn: &DatabaseConnection,
    json_out: bool,
    role: Option<String>,
    is_active: Option<bool>,
    query: Option<String>,
    limit: u64,
) -> Result<(), CliError> {
    if let Some(ref r) = role {
        admin_users::validate_admin_role(r).map_err(CliError::from_app)?;
    }
    let clamped_limit = limit.clamp(1, 200);
    let (rows, total) = admin_users::list_admins(
        conn,
        query.as_deref(),
        role.as_deref(),
        is_active,
        1,
        clamped_limit,
    )
    .await
    .map_err(CliError::from_app)?;

    if json_out {
        let records: Vec<AdminJsonRecord> =
            rows.iter().map(|row| to_json_record(row, None)).collect();
        println!(
            "{}",
            serde_json::to_string_pretty(&records)
                .map_err(|e| CliError::internal(e.to_string()))?
        );
        return Ok(());
    }

    if rows.is_empty() {
        println!("no admin users found");
        return Ok(());
    }

    let id_w = 36;
    let name_w = rows
        .iter()
        .map(|r| r.name.chars().count())
        .max()
        .unwrap_or(4)
        .clamp(4, 24);
    let phone_w = 11;
    let role_w = 16;
    let status_w = 8;

    println!(
        "{:<id_w$}  {:<name_w$}  {:<phone_w$}  {:<role_w$}  {:<status_w$}  CREATED",
        "ID", "NAME", "PHONE", "ROLE", "STATUS"
    );
    for row in &rows {
        let status = if row.is_active { "active" } else { "inactive" };
        let created = row.created_at.format("%Y-%m-%d %H:%M UTC");
        println!(
            "{:<id_w$}  {:<name_w$}  {:<phone_w$}  {:<role_w$}  {:<status_w$}  {}",
            row.id,
            truncate_chars(&row.name, name_w),
            phone::mask(&row.phone),
            row.role,
            status,
            created
        );
    }
    if total > rows.len() as u64 {
        println!("showing {} of {} admins", rows.len(), total);
    }
    Ok(())
}

fn truncate_chars(value: &str, max: usize) -> String {
    let count = value.chars().count();
    if count <= max {
        value.to_string()
    } else if max > 1 {
        let mut out: String = value.chars().take(max - 1).collect();
        out.push('…');
        out
    } else {
        value.chars().take(max).collect()
    }
}

async fn resolve_target_id(
    conn: &DatabaseConnection,
    id: Option<String>,
    phone_arg: Option<String>,
) -> Result<Uuid, CliError> {
    let parsed_id = match (&id, &phone_arg) {
        (Some(_), Some(_)) => return Err(CliError::usage("pass either --id or --phone, not both")),
        (None, None) => {
            return Err(CliError::usage(
                "target requires --id <UUID> or --phone <PHONE>",
            ))
        }
        (Some(raw), None) => {
            Some(Uuid::parse_str(raw.trim()).map_err(|_| CliError::usage("invalid --id UUID"))?)
        }
        (None, Some(_)) => None,
    };

    let target = admin_users::find_admin_by_phone_or_id(conn, parsed_id, phone_arg.as_deref())
        .await
        .map_err(CliError::from_app)?;
    Ok(target.id)
}

#[allow(clippy::too_many_arguments)]
async fn run_update(
    conn: &DatabaseConnection,
    meta: &ClientMeta,
    json_out: bool,
    id: Option<String>,
    phone_arg: Option<String>,
    name: Option<String>,
    role: Option<String>,
    reason: Option<String>,
) -> Result<(), CliError> {
    if name.is_none() && role.is_none() {
        return Err(CliError::usage("update requires --name and/or --role"));
    }
    let target_id = resolve_target_id(conn, id, phone_arg).await?;
    let updated = admin_users::update_admin(
        conn,
        None,
        target_id,
        UpdateAdminInput {
            name,
            role,
            is_active: None,
            reason,
        },
        meta,
    )
    .await
    .map_err(CliError::from_app)?;

    if json_out {
        println!(
            "{}",
            serde_json::to_string_pretty(&to_json_record(&updated, Some("updated")))
                .map_err(|e| CliError::internal(e.to_string()))?
        );
    } else {
        println!(
            "admin updated: id={} phone={} name={} role={} active={}",
            updated.id,
            phone::mask(&updated.phone),
            updated.name,
            updated.role,
            updated.is_active
        );
    }
    Ok(())
}

async fn run_toggle(
    conn: &DatabaseConnection,
    meta: &ClientMeta,
    json_out: bool,
    enable: bool,
    id: Option<String>,
    phone_arg: Option<String>,
    reason: Option<String>,
) -> Result<(), CliError> {
    let target_id = resolve_target_id(conn, id, phone_arg).await?;
    let updated = admin_users::update_admin(
        conn,
        None,
        target_id,
        UpdateAdminInput {
            name: None,
            role: None,
            is_active: Some(enable),
            reason,
        },
        meta,
    )
    .await
    .map_err(CliError::from_app)?;

    let action = if enable { "enabled" } else { "disabled" };
    if json_out {
        println!(
            "{}",
            serde_json::to_string_pretty(&to_json_record(&updated, Some(action)))
                .map_err(|e| CliError::internal(e.to_string()))?
        );
    } else {
        println!(
            "admin {action}: id={} phone={} name={} role={} active={}",
            updated.id,
            phone::mask(&updated.phone),
            updated.name,
            updated.role,
            updated.is_active
        );
    }
    Ok(())
}

fn parse_args(args: &[String]) -> Result<CliInvocation, CliError> {
    let mut env_file: Option<String> = None;
    let mut json = false;
    let mut help = false;
    let mut version = false;
    let mut rest: Vec<String> = Vec::new();

    let mut i = 0;
    while i < args.len() {
        let arg = &args[i];
        if arg == "--json" {
            json = true;
        } else if arg == "--env-file" {
            i += 1;
            let val = args
                .get(i)
                .ok_or_else(|| CliError::usage("--env-file requires a path"))?;
            env_file = Some(val.clone());
        } else if let Some(val) = arg.strip_prefix("--env-file=") {
            if val.is_empty() {
                return Err(CliError::usage("--env-file requires a path"));
            }
            env_file = Some(val.to_string());
        } else if arg == "-h" || arg == "--help" {
            help = true;
        } else if arg == "-V" || arg == "--version" {
            version = true;
        } else {
            rest.push(arg.clone());
        }
        i += 1;
    }

    if version && rest.is_empty() {
        return Ok(CliInvocation {
            env_file,
            json,
            command: Command::Version,
        });
    }

    if rest.is_empty() {
        if help {
            return Ok(CliInvocation {
                env_file,
                json,
                command: Command::Help(HELP_TEXT),
            });
        }
        return Err(CliError::usage("missing subcommand (run with --help)"));
    }

    let sub = rest[0].as_str();
    let tail = &rest[1..];

    if help {
        let text = match sub {
            "create" | "add" => CREATE_HELP,
            "promote" => PROMOTE_HELP,
            "list" | "ls" => LIST_HELP,
            "update" | "set-role" => UPDATE_HELP,
            "disable" | "deactivate" | "enable" | "activate" => TOGGLE_HELP,
            _ => HELP_TEXT,
        };
        return Ok(CliInvocation {
            env_file,
            json,
            command: Command::Help(text),
        });
    }

    let command = match sub {
        "create" | "add" => parse_create(tail)?,
        "promote" => parse_promote(tail)?,
        "list" | "ls" => parse_list(tail)?,
        "update" | "set-role" => parse_update(tail)?,
        "disable" | "deactivate" => parse_toggle(tail, false)?,
        "enable" | "activate" => parse_toggle(tail, true)?,
        other => return Err(CliError::usage(format!("unknown subcommand '{other}'"))),
    };

    Ok(CliInvocation {
        env_file,
        json,
        command,
    })
}

fn next_val(args: &[String], i: &mut usize, flag: &str) -> Result<String, CliError> {
    *i += 1;
    args.get(*i)
        .cloned()
        .ok_or_else(|| CliError::usage(format!("{flag} requires a value")))
}

fn split_eq(arg: &str) -> (&str, Option<&str>) {
    match arg.split_once('=') {
        Some((k, v)) => (k, Some(v)),
        None => (arg, None),
    }
}

fn take_opt_val(
    args: &[String],
    i: &mut usize,
    flag: &str,
    inline: Option<&str>,
) -> Result<String, CliError> {
    if let Some(val) = inline {
        if val.is_empty() {
            return Err(CliError::usage(format!("{flag} requires a value")));
        }
        Ok(val.to_string())
    } else {
        next_val(args, i, flag)
    }
}

fn parse_create(args: &[String]) -> Result<Command, CliError> {
    let mut phone = None;
    let mut name = None;
    let mut role = None;
    let mut reason = None;
    let mut upsert = false;
    let mut non_interactive = false;

    let mut i = 0;
    while i < args.len() {
        let (flag, inline) = split_eq(&args[i]);
        match flag {
            "-p" | "--phone" => phone = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-n" | "--name" => name = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-r" | "--role" => role = Some(take_opt_val(args, &mut i, flag, inline)?),
            "--reason" => reason = Some(take_opt_val(args, &mut i, flag, inline)?),
            "--upsert" => upsert = true,
            "--non-interactive" => non_interactive = true,
            other => {
                return Err(CliError::usage(format!(
                    "unknown option '{other}' for create"
                )))
            }
        }
        i += 1;
    }

    Ok(Command::Create {
        phone,
        name,
        role,
        reason,
        upsert,
        non_interactive,
    })
}

fn parse_promote(args: &[String]) -> Result<Command, CliError> {
    let mut user_id = None;
    let mut phone = None;
    let mut name = None;
    let mut role = admin_entity::ROLE_ADMIN.to_string();
    let mut reason = None;

    let mut i = 0;
    while i < args.len() {
        let (flag, inline) = split_eq(&args[i]);
        match flag {
            "--user-id" => user_id = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-p" | "--phone" => phone = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-n" | "--name" => name = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-r" | "--role" => role = take_opt_val(args, &mut i, flag, inline)?,
            "--reason" => reason = Some(take_opt_val(args, &mut i, flag, inline)?),
            other => {
                return Err(CliError::usage(format!(
                    "unknown option '{other}' for promote"
                )))
            }
        }
        i += 1;
    }

    if user_id.is_none() && phone.is_none() {
        return Err(CliError::usage("promote requires --user-id or --phone"));
    }
    if user_id.is_some() && phone.is_some() {
        return Err(CliError::usage(
            "pass either --user-id or --phone, not both",
        ));
    }

    Ok(Command::Promote {
        user_id,
        phone,
        name,
        role,
        reason,
    })
}

fn parse_list(args: &[String]) -> Result<Command, CliError> {
    let mut role = None;
    let mut active = false;
    let mut inactive = false;
    let mut query = None;
    let mut limit: u64 = 50;

    let mut i = 0;
    while i < args.len() {
        let (flag, inline) = split_eq(&args[i]);
        match flag {
            "-r" | "--role" => role = Some(take_opt_val(args, &mut i, flag, inline)?),
            "--active" => active = true,
            "--inactive" => inactive = true,
            "-q" | "--query" => query = Some(take_opt_val(args, &mut i, flag, inline)?),
            "--limit" => {
                let raw = take_opt_val(args, &mut i, flag, inline)?;
                limit = raw
                    .parse::<u64>()
                    .map_err(|_| CliError::usage("--limit must be a positive integer"))?;
                if limit == 0 {
                    return Err(CliError::usage("--limit must be greater than zero"));
                }
            }
            other => {
                return Err(CliError::usage(format!(
                    "unknown option '{other}' for list"
                )))
            }
        }
        i += 1;
    }

    if active && inactive {
        return Err(CliError::usage(
            "cannot specify both --active and --inactive",
        ));
    }
    let is_active = if active {
        Some(true)
    } else if inactive {
        Some(false)
    } else {
        None
    };

    Ok(Command::List {
        role,
        is_active,
        query,
        limit,
    })
}

fn parse_update(args: &[String]) -> Result<Command, CliError> {
    let mut id = None;
    let mut phone = None;
    let mut name = None;
    let mut role = None;
    let mut reason = None;

    let mut i = 0;
    while i < args.len() {
        let (flag, inline) = split_eq(&args[i]);
        match flag {
            "--id" => id = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-p" | "--phone" => phone = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-n" | "--name" => name = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-r" | "--role" => role = Some(take_opt_val(args, &mut i, flag, inline)?),
            "--reason" => reason = Some(take_opt_val(args, &mut i, flag, inline)?),
            other => {
                return Err(CliError::usage(format!(
                    "unknown option '{other}' for update"
                )))
            }
        }
        i += 1;
    }

    if id.is_none() && phone.is_none() {
        return Err(CliError::usage("update requires --id or --phone"));
    }
    if id.is_some() && phone.is_some() {
        return Err(CliError::usage("pass either --id or --phone, not both"));
    }
    if name.is_none() && role.is_none() {
        return Err(CliError::usage("update requires --name and/or --role"));
    }

    Ok(Command::Update {
        id,
        phone,
        name,
        role,
        reason,
    })
}

fn parse_toggle(args: &[String], enable: bool) -> Result<Command, CliError> {
    let mut id = None;
    let mut phone = None;
    let mut reason = None;

    let mut i = 0;
    while i < args.len() {
        let (flag, inline) = split_eq(&args[i]);
        match flag {
            "--id" => id = Some(take_opt_val(args, &mut i, flag, inline)?),
            "-p" | "--phone" => phone = Some(take_opt_val(args, &mut i, flag, inline)?),
            "--reason" => reason = Some(take_opt_val(args, &mut i, flag, inline)?),
            other => {
                let cmd = if enable { "enable" } else { "disable" };
                return Err(CliError::usage(format!(
                    "unknown option '{other}' for {cmd}"
                )));
            }
        }
        i += 1;
    }

    if id.is_none() && phone.is_none() {
        let cmd = if enable { "enable" } else { "disable" };
        return Err(CliError::usage(format!("{cmd} requires --id or --phone")));
    }
    if id.is_some() && phone.is_some() {
        return Err(CliError::usage("pass either --id or --phone, not both"));
    }

    Ok(Command::Toggle {
        enable,
        id,
        phone,
        reason,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vec_s(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| (*s).to_string()).collect()
    }

    #[test]
    fn parses_create_with_global_flags_before_and_after() {
        let inv = parse_args(&vec_s(&[
            "--env-file",
            ".env.dev",
            "add",
            "--phone=09123456789",
            "-n",
            "مدیر",
            "--role",
            "support",
            "--upsert",
            "--json",
        ]))
        .unwrap();
        assert_eq!(inv.env_file.as_deref(), Some(".env.dev"));
        assert!(inv.json);
        assert_eq!(
            inv.command,
            Command::Create {
                phone: Some("09123456789".to_string()),
                name: Some("مدیر".to_string()),
                role: Some("support".to_string()),
                reason: None,
                upsert: true,
                non_interactive: false,
            }
        );
    }

    #[test]
    fn parses_promote_and_rejects_ambiguous_target() {
        let inv = parse_args(&vec_s(&[
            "promote",
            "--user-id",
            "01950000-0000-7000-8000-000000000001",
            "-r",
            "dispute_reviewer",
            "--reason",
            "تیم داوری",
        ]))
        .unwrap();
        assert_eq!(
            inv.command,
            Command::Promote {
                user_id: Some("01950000-0000-7000-8000-000000000001".to_string()),
                phone: None,
                name: None,
                role: "dispute_reviewer".to_string(),
                reason: Some("تیم داوری".to_string()),
            }
        );

        assert!(parse_args(&vec_s(&[
            "promote",
            "--user-id",
            "u",
            "--phone",
            "09123456789"
        ]))
        .is_err());
        assert!(parse_args(&vec_s(&["promote"])).is_err());
    }

    #[test]
    fn parses_list_update_disable_enable() {
        let list = parse_args(&vec_s(&["ls", "--active", "-q", "0912", "--limit", "10"])).unwrap();
        assert_eq!(
            list.command,
            Command::List {
                role: None,
                is_active: Some(true),
                query: Some("0912".to_string()),
                limit: 10,
            }
        );
        assert!(parse_args(&vec_s(&["list", "--active", "--inactive"])).is_err());

        let update =
            parse_args(&vec_s(&["set-role", "-p", "09123456789", "-r", "support"])).unwrap();
        assert!(matches!(update.command, Command::Update { .. }));
        assert!(parse_args(&vec_s(&["update", "-p", "09123456789"])).is_err());

        let dis = parse_args(&vec_s(&[
            "deactivate",
            "-p",
            "09123456789",
            "--reason",
            "test",
        ]))
        .unwrap();
        assert!(matches!(dis.command, Command::Toggle { enable: false, .. }));

        let en = parse_args(&vec_s(&["enable", "--id", "abc"])).unwrap();
        assert!(matches!(en.command, Command::Toggle { enable: true, .. }));
    }

    #[test]
    fn parses_help_and_rejects_unknown_commands() {
        let help = parse_args(&vec_s(&["--help"])).unwrap();
        assert!(matches!(help.command, Command::Help(_)));
        let sub_help = parse_args(&vec_s(&["create", "--help"])).unwrap();
        assert!(matches!(sub_help.command, Command::Help(_)));
        assert!(parse_args(&vec_s(&["unknown"])).is_err());
        assert!(parse_args(&vec_s(&[])).is_err());
    }
}
