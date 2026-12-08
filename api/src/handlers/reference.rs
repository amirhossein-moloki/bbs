use axum::extract::State;
use axum::Json;
use serde::Serialize;

use crate::errors::AppResult;
use crate::repositories::{reference, settings as settings_repo};
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct CityItem {
    pub id: i16,
    pub name_fa: String,
    pub slug: String,
}

#[derive(Debug, Serialize)]
pub struct CategoryItem {
    pub id: i16,
    pub name_fa: String,
    pub slug: String,
}

#[derive(Debug, Serialize)]
pub struct CitiesView {
    pub data: Vec<CityItem>,
}

#[derive(Debug, Serialize)]
pub struct CategoriesView {
    pub data: Vec<CategoryItem>,
}

#[derive(Debug, Serialize)]
pub struct PublicSettings {
    pub participation_amount_irr: i64,
    pub payment_deadline_hours: i64,
    pub active_loans_limit: i64,
    pub renewal_days: i64,
    pub dispute_window_days: i64,
    pub rating_window_days: i64,
    pub max_book_images: i64,
    pub max_active_listings: i64,
}

pub async fn cities(State(state): State<AppState>) -> AppResult<Json<CitiesView>> {
    let data = reference::list_cities(&state.db)
        .await?
        .into_iter()
        .map(|city| CityItem {
            id: city.id,
            name_fa: city.name_fa,
            slug: city.slug,
        })
        .collect();
    Ok(Json(CitiesView { data }))
}

pub async fn categories(State(state): State<AppState>) -> AppResult<Json<CategoriesView>> {
    let data = reference::list_categories(&state.db)
        .await?
        .into_iter()
        .map(|category| CategoryItem {
            id: category.id,
            name_fa: category.name_fa,
            slug: category.slug,
        })
        .collect();
    Ok(Json(CategoriesView { data }))
}

pub async fn settings_public(State(state): State<AppState>) -> AppResult<Json<PublicSettings>> {
    Ok(Json(PublicSettings {
        participation_amount_irr: settings_repo::get_i64(&state.db, "participation_amount_irr")
            .await?,
        payment_deadline_hours: settings_repo::get_i64(&state.db, "payment_deadline_hours").await?,
        active_loans_limit: settings_repo::get_i64(&state.db, "active_loans_limit").await?,
        renewal_days: settings_repo::get_i64(&state.db, "renewal_days").await?,
        dispute_window_days: settings_repo::get_i64(&state.db, "dispute_window_days").await?,
        rating_window_days: settings_repo::get_i64(&state.db, "rating_window_days").await?,
        max_book_images: settings_repo::get_i64(&state.db, "max_book_images").await?,
        max_active_listings: settings_repo::get_i64(&state.db, "max_active_listings").await?,
    }))
}
