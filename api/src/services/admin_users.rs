use std::collections::HashMap;

use chrono::{DateTime, Utc};
use sea_orm::{ConnectionTrait, DatabaseConnection, Set, TransactionTrait};
use serde_json::json;
use uuid::Uuid;

use crate::entities::{admin_users, cities, users};
use crate::errors::{AppError, AppResult};
use crate::repositories::{admins, audit, reference, sessions, users as users_repo};
use crate::services::auth::ClientMeta;
use crate::utils::phone;

#[derive(Debug, Clone)]
pub struct CreateAdminInput {
    pub user_id: Option<Uuid>,
    pub phone: Option<String>,
    pub name: Option<String>,
    pub role: String,
    pub reason: Option<String>,
    pub upsert: bool,
}

#[derive(Debug, Clone)]
pub struct CreateAdminOutcome {
    pub admin: admin_users::Model,
    pub created: bool,
}

#[derive(Debug, Clone)]
pub struct UpdateAdminInput {
    pub name: Option<String>,
    pub role: Option<String>,
    pub is_active: Option<bool>,
    pub reason: Option<String>,
}

#[derive(Debug, Clone)]
pub struct AdminMemberRow {
    pub user: users::Model,
    pub city: Option<cities::Model>,
    pub loans_count: i64,
    pub admin_account: Option<admin_users::Model>,
}

#[derive(Debug, Clone)]
pub struct AdminMemberDetail {
    pub row: AdminMemberRow,
    pub phone_visible: String,
    pub stats: users_repo::ProfileStats,
    pub loans: Vec<users_repo::AdminUserLoanRow>,
}

pub fn validate_admin_name(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    let len = trimmed.chars().count();
    if !(2..=60).contains(&len) || trimmed.contains('<') || trimmed.contains('>') {
        return Err(AppError::validation_field(
            "name",
            "نام مدیر باید بین ۲ تا ۶۰ کاراکتر باشد.",
        ));
    }
    Ok(trimmed.to_string())
}

pub fn validate_admin_role(raw: &str) -> AppResult<String> {
    let role = raw.trim().to_ascii_lowercase();
    if !admin_users::role_is_valid(&role) {
        return Err(AppError::validation_field(
            "role",
            "نقش مدیریت نامعتبر است.",
        ));
    }
    Ok(role)
}

pub fn validate_optional_reason(raw: Option<&str>) -> AppResult<Option<String>> {
    let Some(trimmed) = raw.map(str::trim).filter(|value| !value.is_empty()) else {
        return Ok(None);
    };
    if trimmed.chars().count() > 300 {
        return Err(AppError::validation_field(
            "reason",
            "دلیل حداکثر ۳۰۰ کاراکتر است.",
        ));
    }
    Ok(Some(trimmed.to_string()))
}

pub fn validate_required_reason(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    let len = trimmed.chars().count();
    if !(5..=300).contains(&len) {
        return Err(AppError::validation_field(
            "reason",
            "دلیل باید بین ۵ تا ۳۰۰ کاراکتر باشد.",
        ));
    }
    Ok(trimmed.to_string())
}

fn admin_snapshot(admin: &admin_users::Model) -> serde_json::Value {
    json!({
        "phone_masked": phone::mask(&admin.phone),
        "name": admin.name,
        "role": admin.role,
        "is_active": admin.is_active,
    })
}

pub async fn create_admin(
    db: &DatabaseConnection,
    actor_id: Option<Uuid>,
    input: CreateAdminInput,
    meta: &ClientMeta,
) -> AppResult<CreateAdminOutcome> {
    let txn = db.begin().await?;
    let outcome = create_admin_in_txn(&txn, actor_id, input, meta).await?;
    txn.commit().await?;
    Ok(outcome)
}

pub async fn create_admin_in_txn<C: ConnectionTrait>(
    txn: &C,
    actor_id: Option<Uuid>,
    input: CreateAdminInput,
    meta: &ClientMeta,
) -> AppResult<CreateAdminOutcome> {
    let role = validate_admin_role(&input.role)?;
    let reason = validate_optional_reason(input.reason.as_deref())?;

    let (phone_value, source_user_id, fallback_name) = if let Some(uid) = input.user_id {
        let user = users_repo::find_by_id(txn, uid)
            .await?
            .ok_or(AppError::NotFound)?;
        if users::status_is_inactive(&user.status) {
            return Err(AppError::Conflict);
        }
        if let Some(raw_phone) = input
            .phone
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            let normalized = phone::normalize(raw_phone).ok_or(AppError::AuthInvalidPhone)?;
            if normalized != user.phone {
                return Err(AppError::validation_field(
                    "phone",
                    "شماره موبایل با حساب کاربر مطابقت ندارد.",
                ));
            }
        }
        (user.phone, Some(user.id), user.display_name)
    } else if let Some(raw_phone) = input
        .phone
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        let normalized = phone::normalize(raw_phone).ok_or(AppError::AuthInvalidPhone)?;
        let existing_user = users_repo::find_by_phone(txn, &normalized).await?;
        let source_id = existing_user.as_ref().map(|user| user.id);
        let display_name = existing_user.and_then(|user| user.display_name);
        (normalized, source_id, display_name)
    } else {
        return Err(AppError::validation_field(
            "phone",
            "شماره موبایل یا شناسه کاربر الزامی است.",
        ));
    };

    let raw_name = input
        .name
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .or(fallback_name
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty()))
        .ok_or_else(|| {
            AppError::validation_field("name", "نام مدیر باید بین ۲ تا ۶۰ کاراکتر باشد.")
        })?;
    let name = validate_admin_name(raw_name)?;

    if let Some(existing) = admins::find_by_phone(txn, &phone_value).await? {
        if !input.upsert {
            return Err(AppError::Conflict);
        }
        if existing.role == admin_users::ROLE_ADMIN
            && existing.is_active
            && role != admin_users::ROLE_ADMIN
        {
            let active_admins = admins::lock_active_full_admins(txn).await?;
            if active_admins.len() <= 1 {
                return Err(AppError::Conflict);
            }
        }

        let before = admin_snapshot(&existing);
        let role_changed = existing.role != role;
        let existing_id = existing.id;

        let mut active: admin_users::ActiveModel = existing.into();
        active.name = Set(name);
        active.role = Set(role);
        active.is_active = Set(true);
        let updated = admins::update(txn, active).await?;

        if role_changed {
            sessions::revoke_all_admin_sessions(txn, existing_id, Utc::now()).await?;
        }

        audit::write(
            txn,
            audit::AuditEntry {
                actor_id,
                action: "admin_update".to_string(),
                target_type: Some("admin".to_string()),
                target_id: Some(updated.id.to_string()),
                before_json: Some(before),
                after_json: Some(admin_snapshot(&updated)),
                reason,
                ip_hash: meta.ip_hash.clone(),
                user_agent: meta.user_agent.clone(),
            },
        )
        .await?;

        return Ok(CreateAdminOutcome {
            admin: updated,
            created: false,
        });
    }

    let created = admins::insert(txn, phone_value, name, role).await?;
    let mut after = admin_snapshot(&created);
    if let Some(uid) = source_user_id {
        if let Some(obj) = after.as_object_mut() {
            obj.insert("source_user_id".to_string(), json!(uid));
        }
    }

    audit::write(
        txn,
        audit::AuditEntry {
            actor_id,
            action: "admin_create".to_string(),
            target_type: Some("admin".to_string()),
            target_id: Some(created.id.to_string()),
            before_json: None,
            after_json: Some(after),
            reason,
            ip_hash: meta.ip_hash.clone(),
            user_agent: meta.user_agent.clone(),
        },
    )
    .await?;

    Ok(CreateAdminOutcome {
        admin: created,
        created: true,
    })
}

pub async fn update_admin(
    db: &DatabaseConnection,
    actor_id: Option<Uuid>,
    target_id: Uuid,
    input: UpdateAdminInput,
    meta: &ClientMeta,
) -> AppResult<admin_users::Model> {
    let txn = db.begin().await?;
    let updated = update_admin_in_txn(&txn, actor_id, target_id, input, meta).await?;
    txn.commit().await?;
    Ok(updated)
}

pub async fn update_admin_in_txn<C: ConnectionTrait>(
    txn: &C,
    actor_id: Option<Uuid>,
    target_id: Uuid,
    input: UpdateAdminInput,
    meta: &ClientMeta,
) -> AppResult<admin_users::Model> {
    if input.name.is_none() && input.role.is_none() && input.is_active.is_none() {
        return Err(AppError::validation_field(
            "body",
            "حداقل یک فیلد برای تغییر لازم است.",
        ));
    }

    let validated_name = match input.name.as_deref() {
        Some(raw) => Some(validate_admin_name(raw)?),
        None => None,
    };
    let validated_role = match input.role.as_deref() {
        Some(raw) => Some(validate_admin_role(raw)?),
        None => None,
    };
    let reason = validate_optional_reason(input.reason.as_deref())?;

    let target = admins::find_by_id_for_update(txn, target_id)
        .await?
        .ok_or(AppError::NotFound)?;

    let next_name = validated_name.unwrap_or_else(|| target.name.clone());
    let next_role = validated_role.unwrap_or_else(|| target.role.clone());
    let next_active = input.is_active.unwrap_or(target.is_active);

    if actor_id == Some(target.id)
        && (!next_active
            || (target.role == admin_users::ROLE_ADMIN && next_role != admin_users::ROLE_ADMIN))
    {
        return Err(AppError::Conflict);
    }

    if target.role == admin_users::ROLE_ADMIN
        && target.is_active
        && (next_role != admin_users::ROLE_ADMIN || !next_active)
    {
        let active_admins = admins::lock_active_full_admins(txn).await?;
        if active_admins.len() <= 1 {
            return Err(AppError::Conflict);
        }
    }

    let before = admin_snapshot(&target);
    let was_active = target.is_active;
    let old_role = target.role.clone();
    let target_uuid = target.id;

    let mut active: admin_users::ActiveModel = target.into();
    active.name = Set(next_name);
    active.role = Set(next_role.clone());
    active.is_active = Set(next_active);
    let updated = admins::update(txn, active).await?;

    if next_role != old_role || !next_active {
        sessions::revoke_all_admin_sessions(txn, target_uuid, Utc::now()).await?;
    }

    let action = if was_active && !next_active {
        "admin_deactivate"
    } else if !was_active && next_active {
        "admin_activate"
    } else {
        "admin_update"
    };

    audit::write(
        txn,
        audit::AuditEntry {
            actor_id,
            action: action.to_string(),
            target_type: Some("admin".to_string()),
            target_id: Some(updated.id.to_string()),
            before_json: Some(before),
            after_json: Some(admin_snapshot(&updated)),
            reason,
            ip_hash: meta.ip_hash.clone(),
            user_agent: meta.user_agent.clone(),
        },
    )
    .await?;

    Ok(updated)
}

pub async fn list_admins(
    db: &DatabaseConnection,
    q: Option<&str>,
    role: Option<&str>,
    is_active: Option<bool>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<admin_users::Model>, u64)> {
    admins::list(db, q, role, is_active, page, limit).await
}

pub async fn find_admin_by_phone_or_id(
    db: &DatabaseConnection,
    id: Option<Uuid>,
    phone_raw: Option<&str>,
) -> AppResult<admin_users::Model> {
    if let Some(id) = id {
        return admins::find_by_id(db, id).await?.ok_or(AppError::NotFound);
    }
    let Some(raw) = phone_raw.map(str::trim).filter(|value| !value.is_empty()) else {
        return Err(AppError::validation_field(
            "phone",
            "شماره موبایل یا شناسه مدیر الزامی است.",
        ));
    };
    let normalized = phone::normalize(raw).ok_or(AppError::AuthInvalidPhone)?;
    admins::find_by_phone(db, &normalized)
        .await?
        .ok_or(AppError::NotFound)
}

pub async fn list_members(
    db: &DatabaseConnection,
    q: Option<&str>,
    status: Option<&str>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<AdminMemberRow>, u64)> {
    let (users_list, total) = users_repo::list_for_admin(db, q, status, page, limit).await?;
    if users_list.is_empty() {
        return Ok((Vec::new(), total));
    }

    let user_ids: Vec<Uuid> = users_list.iter().map(|user| user.id).collect();
    let phones: Vec<String> = users_list.iter().map(|user| user.phone.clone()).collect();

    let (cities_list, loan_counts, admin_list) = tokio::try_join!(
        reference::list_cities(db),
        users_repo::loan_counts_by_users(db, &user_ids),
        admins::find_by_phones(db, &phones)
    )?;

    let city_map: HashMap<i16, cities::Model> = cities_list
        .into_iter()
        .map(|city| (city.id, city))
        .collect();
    let admin_map: HashMap<String, admin_users::Model> = admin_list
        .into_iter()
        .map(|admin| (admin.phone.clone(), admin))
        .collect();

    let rows = users_list
        .into_iter()
        .map(|user| {
            let city = user.city_id.and_then(|id| city_map.get(&id).cloned());
            let loans_count = loan_counts.get(&user.id).copied().unwrap_or(0);
            let admin_account = admin_map.get(&user.phone).cloned();
            AdminMemberRow {
                user,
                city,
                loans_count,
                admin_account,
            }
        })
        .collect();

    Ok((rows, total))
}

pub async fn get_member_detail(
    db: &DatabaseConnection,
    user_id: Uuid,
    reveal_full_phone: bool,
) -> AppResult<AdminMemberDetail> {
    let user = users_repo::find_by_id(db, user_id)
        .await?
        .ok_or(AppError::NotFound)?;
    let city = match user.city_id {
        Some(city_id) => reference::city_by_id(db, city_id).await?,
        None => None,
    };
    let ids = [user.id];
    let (stats, loans, loan_counts, admin_account) = tokio::try_join!(
        users_repo::profile_stats(db, user.id),
        users_repo::recent_loans_for_user(db, user.id, 10),
        users_repo::loan_counts_by_users(db, &ids),
        admins::find_by_phone(db, &user.phone),
    )?;
    let loans_count = loan_counts.get(&user.id).copied().unwrap_or(0);
    let phone_visible = if reveal_full_phone {
        user.phone.clone()
    } else {
        phone::mask(&user.phone)
    };

    Ok(AdminMemberDetail {
        row: AdminMemberRow {
            user,
            city,
            loans_count,
            admin_account,
        },
        phone_visible,
        stats,
        loans,
    })
}

pub async fn set_member_suspended(
    db: &DatabaseConnection,
    actor_id: Uuid,
    user_id: Uuid,
    suspended: bool,
    reason_raw: &str,
    meta: &ClientMeta,
) -> AppResult<AdminMemberRow> {
    let reason = validate_required_reason(reason_raw)?;

    let txn = db.begin().await?;
    let user = users_repo::find_by_id_for_update(&txn, user_id)
        .await?
        .ok_or(AppError::NotFound)?;
    if user.status == "deactivated" {
        return Err(AppError::Conflict);
    }

    let before_status = user.status.clone();
    let now: DateTime<Utc> = Utc::now();
    let has_complete_profile = user.display_name.is_some() && user.city_id.is_some();
    let token_version = user.token_version;

    let mut active: users::ActiveModel = user.into();
    if suspended {
        active.status = Set("suspended".to_string());
        active.suspended_reason = Set(Some(reason.clone()));
        active.token_version = Set(token_version + 1);
        active.updated_at = Set(now);
    } else {
        let restored = if has_complete_profile {
            "active"
        } else {
            "pending_profile"
        };
        active.status = Set(restored.to_string());
        active.suspended_reason = Set(None);
        active.updated_at = Set(now);
    }
    let updated = users_repo::save(&txn, active).await?;

    if suspended {
        sessions::revoke_all_user_sessions(&txn, updated.id, "admin_suspend", now).await?;
    }

    let after_status = updated.status.clone();
    audit::write(
        &txn,
        audit::AuditEntry {
            actor_id: Some(actor_id),
            action: if suspended {
                "user_suspend".to_string()
            } else {
                "user_unsuspend".to_string()
            },
            target_type: Some("user".to_string()),
            target_id: Some(updated.id.to_string()),
            before_json: Some(json!({ "status": before_status })),
            after_json: Some(json!({ "status": after_status })),
            reason: Some(reason),
            ip_hash: meta.ip_hash.clone(),
            user_agent: meta.user_agent.clone(),
        },
    )
    .await?;

    txn.commit().await?;

    let city = match updated.city_id {
        Some(city_id) => reference::city_by_id(db, city_id).await?,
        None => None,
    };
    let ids = [updated.id];
    let (loan_counts, admin_account) = tokio::try_join!(
        users_repo::loan_counts_by_users(db, &ids),
        admins::find_by_phone(db, &updated.phone),
    )?;
    let loans_count = loan_counts.get(&updated.id).copied().unwrap_or(0);

    Ok(AdminMemberRow {
        user: updated,
        city,
        loans_count,
        admin_account,
    })
}
