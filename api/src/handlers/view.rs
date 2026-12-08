use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

use crate::entities::{admin_users, users};
use crate::services::profile::{self, ProfileSnapshot};
use crate::state::AppState;
use crate::utils::phone;

#[derive(Debug, Serialize)]
pub struct CityView {
    pub id: i16,
    pub name_fa: String,
}

#[derive(Debug, Serialize)]
pub struct StatsView {
    pub completed_loans: i64,
    pub on_time_returns: i64,
    pub late_returns: i64,
    pub damages: i64,
    pub lost: i64,
    pub avg_rating: Option<f64>,
    pub rating_count: i64,
}

#[derive(Debug, Serialize)]
pub struct MeView {
    pub id: Uuid,
    pub phone: String,
    pub display_name: String,
    pub avatar_url: Option<String>,
    pub city: Option<CityView>,
    pub joined_at: DateTime<Utc>,
    pub bio: Option<String>,
    pub status: String,
    pub stats: StatsView,
}

#[derive(Debug, Serialize)]
pub struct AdminView {
    pub id: Uuid,
    pub name: String,
    pub role: String,
}

pub fn me(state: &AppState, snapshot: ProfileSnapshot) -> MeView {
    let users::Model {
        id,
        phone: raw_phone,
        display_name,
        avatar_key,
        bio,
        status,
        created_at,
        ..
    } = snapshot.user;
    MeView {
        id,
        phone: phone::mask(&raw_phone),
        display_name: display_name.unwrap_or_default(),
        avatar_url: avatar_key
            .as_deref()
            .map(|key| state.storage.public_url(key)),
        city: snapshot.city.map(|city| CityView {
            id: city.id,
            name_fa: city.name_fa,
        }),
        joined_at: created_at,
        bio,
        status,
        stats: StatsView {
            completed_loans: snapshot.stats.completed_loans,
            on_time_returns: snapshot.stats.on_time_returns,
            late_returns: snapshot.stats.late_returns,
            damages: snapshot.stats.damages,
            lost: snapshot.stats.lost,
            avg_rating: snapshot.stats.avg_rating,
            rating_count: snapshot.stats.rating_count,
        },
    }
}

pub fn onboarded(user: &users::Model) -> bool {
    profile::is_onboarded(user)
}

pub fn admin(admin: &admin_users::Model) -> AdminView {
    AdminView {
        id: admin.id,
        name: admin.name.clone(),
        role: admin.role.clone(),
    }
}
