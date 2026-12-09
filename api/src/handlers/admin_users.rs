use std::collections::HashMap;
use std::net::SocketAddr;

use axum::extract::{ConnectInfo, Path, Query, State};
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::entities::admin_users as admin_entity;
use crate::errors::{AppError, AppResult};
use crate::extract::ValidatedJson;
use crate::handlers::client_meta;
use crate::handlers::view::{CityView, StatsView};
use crate::middleware::admin::{AdminCapability, AdminUser};
use crate::services::admin_users::{
    self, AdminMemberDetail, AdminMemberRow, CreateAdminInput, UpdateAdminInput,
};
use crate::state::AppState;
use crate::utils::phone;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CreateAdminBody {
    pub user_id: Option<String>,
    pub phone: Option<String>,
    pub name: Option<String>,
    pub role: String,
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UpdateAdminBody {
    pub name: Option<String>,
    pub role: Option<String>,
    pub is_active: Option<bool>,
    pub reason: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ReasonBody {
    pub reason: String,
}

#[derive(Debug, Serialize)]
pub struct PageMeta {
    pub page: u64,
    pub limit: u64,
    pub total: u64,
    pub has_next: bool,
}

#[derive(Debug, Serialize)]
pub struct AdminAccountView {
    pub id: Uuid,
    pub name: String,
    pub phone_masked: String,
    pub role: String,
    pub is_active: bool,
    pub is_self: bool,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct AdminAccountListView {
    pub data: Vec<AdminAccountView>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct AdminAccountSummaryView {
    pub id: Uuid,
    pub name: String,
    pub role: String,
    pub is_active: bool,
}

#[derive(Debug, Serialize)]
pub struct AdminUserRowView {
    pub id: Uuid,
    pub display_name: String,
    pub phone_masked: String,
    pub city: Option<CityView>,
    pub status: String,
    pub joined_at: DateTime<Utc>,
    pub loans_count: i64,
    pub admin_account: Option<AdminAccountSummaryView>,
}

#[derive(Debug, Serialize)]
pub struct AdminUserListView {
    pub data: Vec<AdminUserRowView>,
    pub meta: PageMeta,
}

#[derive(Debug, Serialize)]
pub struct AdminUserLoanView {
    pub id: Uuid,
    pub status: String,
    pub book_title: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct AdminUserDisputeView {
    pub id: Uuid,
    pub status: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct AdminUserDetailView {
    pub id: Uuid,
    pub display_name: String,
    pub phone_masked: String,
    pub phone: String,
    pub city: Option<CityView>,
    pub status: String,
    pub suspended_reason: Option<String>,
    pub bio: Option<String>,
    pub joined_at: DateTime<Utc>,
    pub loans_count: i64,
    pub admin_account: Option<AdminAccountSummaryView>,
    pub stats: StatsView,
    pub loans: Vec<AdminUserLoanView>,
    pub disputes: Vec<AdminUserDisputeView>,
}

pub async fn list_admins(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<AdminAccountListView>> {
    let meta = client_meta(&state, &headers, peer);
    admin
        .require_audited(
            &state,
            AdminCapability::ManageAdmins,
            &meta,
            "admin_admins_list",
        )
        .await?;

    let page = parse_positive_u64(raw.get("page"), "page", 1)?;
    let limit = parse_positive_u64(raw.get("limit"), "limit", 20)?.clamp(1, 50);
    let q = raw.get("q").map(String::as_str);

    let role = match raw.get("role").map(String::as_str).map(str::trim) {
        None | Some("") | Some("all") => None,
        Some(value) if admin_entity::role_is_valid(value) => Some(value),
        Some(_) => return Err(AppError::validation_field("role", "فیلتر نقش نامعتبر است.")),
    };

    let is_active = match raw.get("is_active").map(String::as_str).map(str::trim) {
        None | Some("") | Some("all") => None,
        Some("true" | "1" | "active") => Some(true),
        Some("false" | "0" | "inactive") => Some(false),
        Some(_) => {
            return Err(AppError::validation_field(
                "is_active",
                "فیلتر وضعیت مدیر نامعتبر است.",
            ))
        }
    };

    let (rows, total) =
        admin_users::list_admins(&state.db, q, role, is_active, page, limit).await?;
    let actor_id = admin.admin.id;
    let data = rows
        .into_iter()
        .map(|row| to_admin_account_view(row, actor_id))
        .collect();

    Ok(Json(AdminAccountListView {
        data,
        meta: PageMeta {
            page,
            limit,
            total,
            has_next: page * limit < total,
        },
    }))
}

pub async fn create_admin(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    ValidatedJson(body): ValidatedJson<CreateAdminBody>,
) -> AppResult<(StatusCode, Json<AdminAccountView>)> {
    let meta = client_meta(&state, &headers, peer);
    admin
        .require_audited(
            &state,
            AdminCapability::ManageAdmins,
            &meta,
            "admin_admins_create",
        )
        .await?;

    let user_id = match body
        .user_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(raw) => Some(
            Uuid::parse_str(raw)
                .map_err(|_| AppError::validation_field("user_id", "شناسه کاربر نامعتبر است."))?,
        ),
        None => None,
    };

    let outcome = admin_users::create_admin(
        &state.db,
        Some(admin.admin.id),
        CreateAdminInput {
            user_id,
            phone: body.phone,
            name: body.name,
            role: body.role,
            reason: body.reason,
            upsert: false,
        },
        &meta,
    )
    .await?;

    Ok((
        StatusCode::CREATED,
        Json(to_admin_account_view(outcome.admin, admin.admin.id)),
    ))
}

pub async fn update_admin(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    Path(id): Path<String>,
    ValidatedJson(body): ValidatedJson<UpdateAdminBody>,
) -> AppResult<Json<AdminAccountView>> {
    let meta = client_meta(&state, &headers, peer);
    admin
        .require_audited(
            &state,
            AdminCapability::ManageAdmins,
            &meta,
            "admin_admins_update",
        )
        .await?;

    let target_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let updated = admin_users::update_admin(
        &state.db,
        Some(admin.admin.id),
        target_id,
        UpdateAdminInput {
            name: body.name,
            role: body.role,
            is_active: body.is_active,
            reason: body.reason,
        },
        &meta,
    )
    .await?;

    Ok(Json(to_admin_account_view(updated, admin.admin.id)))
}

pub async fn list_users(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    Query(raw): Query<HashMap<String, String>>,
) -> AppResult<Json<AdminUserListView>> {
    let meta = client_meta(&state, &headers, peer);
    admin
        .require_audited(
            &state,
            AdminCapability::ViewOperations,
            &meta,
            "admin_users_list",
        )
        .await?;

    let page = parse_positive_u64(raw.get("page"), "page", 1)?;
    let limit = parse_positive_u64(raw.get("limit"), "limit", 20)?.clamp(1, 50);
    let q = raw.get("q").map(String::as_str);

    let status = match raw.get("status").map(String::as_str).map(str::trim) {
        None | Some("") | Some("all") => None,
        Some(value @ ("pending_profile" | "active" | "suspended" | "deactivated")) => Some(value),
        Some(_) => {
            return Err(AppError::validation_field(
                "status",
                "فیلتر وضعیت کاربر نامعتبر است.",
            ))
        }
    };

    let (rows, total) = admin_users::list_members(&state.db, q, status, page, limit).await?;
    let data = rows.into_iter().map(to_user_row_view).collect();

    Ok(Json(AdminUserListView {
        data,
        meta: PageMeta {
            page,
            limit,
            total,
            has_next: page * limit < total,
        },
    }))
}

pub async fn get_user(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    Path(id): Path<String>,
) -> AppResult<Json<AdminUserDetailView>> {
    let meta = client_meta(&state, &headers, peer);
    admin
        .require_audited(
            &state,
            AdminCapability::ViewOperations,
            &meta,
            "admin_users_detail",
        )
        .await?;

    let user_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let reveal_full_phone = admin.admin.role == admin_entity::ROLE_ADMIN;
    let detail = admin_users::get_member_detail(&state.db, user_id, reveal_full_phone).await?;
    Ok(Json(to_user_detail_view(detail)))
}

pub async fn suspend_user(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    Path(id): Path<String>,
    ValidatedJson(body): ValidatedJson<ReasonBody>,
) -> AppResult<Json<AdminUserRowView>> {
    toggle_user_suspension(state, admin, headers, peer, id, true, body.reason).await
}

pub async fn unsuspend_user(
    State(state): State<AppState>,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    Path(id): Path<String>,
    ValidatedJson(body): ValidatedJson<ReasonBody>,
) -> AppResult<Json<AdminUserRowView>> {
    toggle_user_suspension(state, admin, headers, peer, id, false, body.reason).await
}

async fn toggle_user_suspension(
    state: AppState,
    admin: AdminUser,
    headers: HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
    id: String,
    suspended: bool,
    reason: String,
) -> AppResult<Json<AdminUserRowView>> {
    let meta = client_meta(&state, &headers, peer);
    let action = if suspended {
        "admin_users_suspend"
    } else {
        "admin_users_unsuspend"
    };
    admin
        .require_audited(&state, AdminCapability::ManageUsers, &meta, action)
        .await?;

    let user_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let row = admin_users::set_member_suspended(
        &state.db,
        admin.admin.id,
        user_id,
        suspended,
        &reason,
        &meta,
    )
    .await?;

    Ok(Json(to_user_row_view(row)))
}

fn to_admin_account_view(model: admin_entity::Model, actor_id: Uuid) -> AdminAccountView {
    AdminAccountView {
        id: model.id,
        name: model.name,
        phone_masked: phone::mask(&model.phone),
        role: model.role,
        is_active: model.is_active,
        is_self: model.id == actor_id,
        created_at: model.created_at,
    }
}

fn to_admin_summary(model: admin_entity::Model) -> AdminAccountSummaryView {
    AdminAccountSummaryView {
        id: model.id,
        name: model.name,
        role: model.role,
        is_active: model.is_active,
    }
}

fn to_user_row_view(row: AdminMemberRow) -> AdminUserRowView {
    AdminUserRowView {
        id: row.user.id,
        display_name: row
            .user
            .display_name
            .filter(|name| !name.trim().is_empty())
            .unwrap_or_else(|| "بدون نام".to_string()),
        phone_masked: phone::mask(&row.user.phone),
        city: row.city.map(|city| CityView {
            id: city.id,
            name_fa: city.name_fa,
        }),
        status: row.user.status,
        joined_at: row.user.created_at,
        loans_count: row.loans_count,
        admin_account: row.admin_account.map(to_admin_summary),
    }
}

fn to_user_detail_view(detail: AdminMemberDetail) -> AdminUserDetailView {
    let bio = detail.row.user.bio.clone();
    let suspended_reason = detail.row.user.suspended_reason.clone();
    let base = to_user_row_view(detail.row);
    AdminUserDetailView {
        id: base.id,
        display_name: base.display_name,
        phone_masked: base.phone_masked,
        phone: detail.phone_visible,
        city: base.city,
        status: base.status,
        suspended_reason,
        bio,
        joined_at: base.joined_at,
        loans_count: base.loans_count,
        admin_account: base.admin_account,
        stats: StatsView {
            completed_loans: detail.stats.completed_loans,
            on_time_returns: detail.stats.on_time_returns,
            late_returns: detail.stats.late_returns,
            damages: detail.stats.damages,
            lost: detail.stats.lost,
            avg_rating: detail.stats.avg_rating,
            rating_count: detail.stats.rating_count,
        },
        loans: detail
            .loans
            .into_iter()
            .map(|loan| AdminUserLoanView {
                id: loan.id,
                status: loan.status,
                book_title: loan.book_title,
                created_at: loan.created_at,
            })
            .collect(),
        disputes: Vec::new(),
    }
}

fn parse_positive_u64(value: Option<&String>, field: &str, default: u64) -> AppResult<u64> {
    match value.map(String::as_str).map(str::trim) {
        Some(raw) if !raw.is_empty() => {
            let parsed = raw
                .parse::<u64>()
                .map_err(|_| AppError::validation_field(field, "مقدار عددی نامعتبر است."))?;
            if parsed == 0 {
                return Err(AppError::validation_field(
                    field,
                    "مقدار باید بزرگ‌تر از صفر باشد.",
                ));
            }
            Ok(parsed)
        }
        _ => Ok(default),
    }
}
