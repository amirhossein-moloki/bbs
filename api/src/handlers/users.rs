use axum::extract::{Path, State};
use axum::Json;
use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::handlers::view::{CityView, StatsView};
use crate::repositories::{ratings as ratings_repo, reference, users as users_repo};
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct PublicRating {
    pub stars: i16,
    pub comment: Option<String>,
    pub rater_name: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct PublicProfile {
    pub id: Uuid,
    pub display_name: String,
    pub avatar_url: Option<String>,
    pub city: Option<CityView>,
    pub joined_at: DateTime<Utc>,
    pub bio: Option<String>,
    pub stats: StatsView,
    pub ratings: Vec<PublicRating>,
}

pub async fn get_public(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> AppResult<Json<PublicProfile>> {
    let user_id = id.parse::<Uuid>().map_err(|_| AppError::NotFound)?;
    let user = users_repo::find_by_id(&state.db, user_id)
        .await?
        .filter(crate::services::profile::is_onboarded)
        .ok_or(AppError::NotFound)?;
    let city = match user.city_id {
        Some(city_id) => reference::city_by_id(&state.db, city_id).await?,
        None => None,
    };
    let stats = users_repo::profile_stats(&state.db, user.id).await?;
    let ratings = ratings_repo::recent_visible(&state.db, user.id, 5).await?;
    let rater_ids = ratings
        .iter()
        .map(|rating| rating.rater_id)
        .collect::<Vec<_>>();
    let raters = users_repo::find_many_by_ids(&state.db, &rater_ids).await?;

    Ok(Json(PublicProfile {
        id: user.id,
        display_name: user.display_name.clone().unwrap_or_default(),
        avatar_url: user
            .avatar_key
            .as_deref()
            .map(|key| state.storage.public_url(key)),
        city: city.map(|city| CityView {
            id: city.id,
            name_fa: city.name_fa,
        }),
        joined_at: user.created_at,
        bio: user.bio.clone(),
        stats: StatsView {
            completed_loans: stats.completed_loans,
            on_time_returns: stats.on_time_returns,
            late_returns: stats.late_returns,
            damages: stats.damages,
            lost: stats.lost,
            avg_rating: stats.avg_rating,
            rating_count: stats.rating_count,
        },
        ratings: ratings
            .into_iter()
            .map(|rating| PublicRating {
                stars: rating.stars,
                comment: rating.comment,
                rater_name: raters
                    .iter()
                    .find(|rater| rater.id == rating.rater_id)
                    .and_then(|rater| rater.display_name.clone())
                    .unwrap_or_else(|| "کاربر".to_string()),
                created_at: rating.created_at,
            })
            .collect(),
    }))
}
