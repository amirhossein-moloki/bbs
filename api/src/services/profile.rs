use chrono::Utc;
use sea_orm::Set;

use crate::entities::{cities, users};
use crate::errors::{AppError, AppResult};
use crate::repositories::{reference, users as users_repo};
use crate::state::AppState;

#[derive(Debug, Default)]
pub struct ProfileUpdate {
    pub display_name: Option<String>,
    pub city_id: Option<i16>,
    pub bio: Option<String>,
}

pub struct ProfileSnapshot {
    pub user: users::Model,
    pub city: Option<cities::Model>,
    pub stats: users_repo::ProfileStats,
}

pub async fn snapshot(state: &AppState, user_id: uuid::Uuid) -> AppResult<ProfileSnapshot> {
    let user = users_repo::find_by_id(&state.db, user_id)
        .await?
        .ok_or(AppError::Unauthorized)?;
    let city = match user.city_id {
        Some(city_id) => reference::city_by_id(&state.db, city_id).await?,
        None => None,
    };
    let stats = users_repo::profile_stats(&state.db, user_id).await?;
    Ok(ProfileSnapshot { user, city, stats })
}

pub async fn update(
    state: &AppState,
    current: users::Model,
    input: ProfileUpdate,
) -> AppResult<users::Model> {
    let mut display_name = current.display_name.clone();
    let mut city_id = current.city_id;
    let mut bio = current.bio.clone();

    if let Some(raw_name) = input.display_name {
        let name = raw_name.trim();
        let length = name.chars().count();
        if !(2..=40).contains(&length) {
            return Err(AppError::ProfileNameInvalid);
        }
        display_name = Some(name.to_string());
    }

    if let Some(new_city_id) = input.city_id {
        let city = reference::city_by_id(&state.db, new_city_id).await?;
        if city.is_none_or(|city| !city.is_active) {
            return Err(AppError::validation_field(
                "city_id",
                "شهر انتخابی معتبر نیست.",
            ));
        }
        city_id = Some(new_city_id);
    }

    if let Some(raw_bio) = input.bio {
        let text = raw_bio.trim();
        if text.chars().count() > 200 {
            return Err(AppError::validation_field(
                "bio",
                "بیوگرافی حداکثر ۲۰۰ کاراکتر است.",
            ));
        }
        bio = if text.is_empty() {
            None
        } else {
            Some(text.to_string())
        };
    }

    let mut active: users::ActiveModel = current.clone().into();
    active.display_name = Set(display_name.clone());
    active.city_id = Set(city_id);
    active.bio = Set(bio);
    if current.status == "pending_profile" && display_name.is_some() && city_id.is_some() {
        active.status = Set("active".to_string());
    }
    active.updated_at = Set(Utc::now());

    users_repo::save(&state.db, active).await
}

pub async fn avatar_key(state: &AppState, user_id: uuid::Uuid, key: &str) -> AppResult<()> {
    let Some(user) = users_repo::find_by_id(&state.db, user_id).await? else {
        return Err(AppError::Unauthorized);
    };
    let mut active: users::ActiveModel = user.into();
    active.avatar_key = Set(Some(key.to_string()));
    active.updated_at = Set(Utc::now());
    users_repo::save(&state.db, active).await?;
    Ok(())
}

pub fn is_onboarded(user: &users::Model) -> bool {
    user.display_name.is_some() && user.city_id.is_some() && user.status == "active"
}
