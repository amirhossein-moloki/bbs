use sea_orm::sea_query::Expr;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, Condition, ConnectionTrait, EntityTrait, PaginatorTrait,
    QueryFilter, QueryOrder, QuerySelect, Set,
};
use uuid::Uuid;

use crate::entities::{book_images, books, loans};
use crate::errors::AppResult;

const NONTERMINAL_LOAN_SQL: &str = "NOT EXISTS (SELECT 1 FROM loans l WHERE l.book_id = books.id \
     AND l.status IN ('awaiting_payment','awaiting_handover','active'))";
const HAS_NONTERMINAL_LOAN_SQL: &str = "EXISTS (SELECT 1 FROM loans l WHERE l.book_id = books.id \
     AND l.status IN ('awaiting_payment','awaiting_handover','active'))";

#[derive(Debug, Default)]
pub struct BookListFilter {
    pub q: Option<String>,
    pub category_id: Option<i16>,
    pub city_id: Option<i16>,
    pub condition: Option<String>,
    pub owner_id: Option<Uuid>,
    pub availability: Option<String>,
    pub sort: Option<String>,
    pub page: u64,
    pub limit: u64,
}

pub async fn insert<C: ConnectionTrait>(
    conn: &C,
    book: books::ActiveModel,
) -> AppResult<books::Model> {
    Ok(book.insert(conn).await?)
}

pub async fn find_by_id<C: ConnectionTrait>(conn: &C, id: Uuid) -> AppResult<Option<books::Model>> {
    Ok(books::Entity::find_by_id(id).one(conn).await?)
}

pub async fn find_many_by_ids<C: ConnectionTrait>(
    conn: &C,
    ids: &[Uuid],
) -> AppResult<Vec<books::Model>> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    Ok(books::Entity::find()
        .filter(books::Column::Id.is_in(ids.iter().copied()))
        .all(conn)
        .await?)
}

pub async fn find_by_id_for_update<C: ConnectionTrait>(
    conn: &C,
    id: Uuid,
) -> AppResult<Option<books::Model>> {
    Ok(books::Entity::find_by_id(id)
        .lock_exclusive()
        .one(conn)
        .await?)
}

pub async fn save<C: ConnectionTrait>(
    conn: &C,
    book: books::ActiveModel,
) -> AppResult<books::Model> {
    Ok(book.update(conn).await?)
}

pub async fn has_nonterminal_loan<C: ConnectionTrait>(conn: &C, book_id: Uuid) -> AppResult<bool> {
    let count = loans::Entity::find()
        .filter(loans::Column::BookId.eq(book_id))
        .filter(loans::Column::Status.is_in(["awaiting_payment", "awaiting_handover", "active"]))
        .count(conn)
        .await?;
    Ok(count > 0)
}

pub async fn count_active_by_owner<C: ConnectionTrait>(conn: &C, owner_id: Uuid) -> AppResult<u64> {
    Ok(books::Entity::find()
        .filter(books::Column::OwnerId.eq(owner_id))
        .filter(books::Column::Status.eq("active"))
        .count(conn)
        .await?)
}

pub async fn list<C: ConnectionTrait>(
    conn: &C,
    filter: &BookListFilter,
) -> AppResult<(Vec<books::Model>, u64)> {
    let mut query = books::Entity::find().filter(books::Column::Status.eq("active"));
    match filter.availability.as_deref() {
        Some("on_loan") => {
            query = query.filter(Expr::cust(HAS_NONTERMINAL_LOAN_SQL));
        }
        Some("all") => {}
        _ => {
            query = query.filter(Expr::cust(NONTERMINAL_LOAN_SQL));
        }
    }

    if let Some(q) = filter.q.as_deref().filter(|q| !q.is_empty()) {
        query = query.filter(
            Condition::any()
                .add(books::Column::TitleNorm.contains(q))
                .add(books::Column::AuthorNorm.contains(q))
                .add(books::Column::TranslatorNorm.contains(q))
                .add(books::Column::PublisherNorm.contains(q))
                .add(books::Column::Isbn.contains(q)),
        );
    }
    if let Some(category_id) = filter.category_id {
        query = query.filter(books::Column::CategoryId.eq(category_id));
    }
    if let Some(city_id) = filter.city_id {
        query = query.filter(books::Column::CityId.eq(city_id));
    }
    if let Some(condition) = filter.condition.as_deref() {
        query = query.filter(books::Column::Condition.eq(condition));
    }
    if let Some(owner_id) = filter.owner_id {
        query = query.filter(books::Column::OwnerId.eq(owner_id));
    }

    let total = query.clone().count(conn).await?;
    let query = match filter.sort.as_deref() {
        Some("oldest") => query.order_by_asc(books::Column::CreatedAt),
        Some("title") => query.order_by_asc(books::Column::TitleNorm),
        Some("duration") => query.order_by_asc(books::Column::DurationDays),
        _ => query.order_by_desc(books::Column::CreatedAt),
    };
    let rows = query
        .offset((filter.page.saturating_sub(1)) * filter.limit)
        .limit(filter.limit)
        .all(conn)
        .await?;
    Ok((rows, total))
}

pub async fn list_by_owner<C: ConnectionTrait>(
    conn: &C,
    owner_id: Uuid,
    status: Option<&str>,
    page: u64,
    limit: u64,
) -> AppResult<(Vec<books::Model>, u64)> {
    let mut query = books::Entity::find().filter(books::Column::OwnerId.eq(owner_id));
    match status {
        Some(status) => {
            if status != "removed" {
                query = query.filter(books::Column::Status.ne("removed"));
            }
            query = query.filter(books::Column::Status.eq(status));
        }
        None => {
            query = query.filter(books::Column::Status.ne("removed"));
        }
    }
    let total = query.clone().count(conn).await?;
    let rows = query
        .order_by_desc(books::Column::CreatedAt)
        .offset((page.saturating_sub(1)) * limit)
        .limit(limit)
        .all(conn)
        .await?;
    Ok((rows, total))
}

pub async fn similar<C: ConnectionTrait>(
    conn: &C,
    category_id: i16,
    exclude_id: Uuid,
    limit: u64,
) -> AppResult<Vec<books::Model>> {
    Ok(books::Entity::find()
        .filter(books::Column::Status.eq("active"))
        .filter(books::Column::CategoryId.eq(category_id))
        .filter(books::Column::Id.ne(exclude_id))
        .filter(Expr::cust(NONTERMINAL_LOAN_SQL))
        .order_by_desc(books::Column::CreatedAt)
        .limit(limit)
        .all(conn)
        .await?)
}

pub async fn images_for_book<C: ConnectionTrait>(
    conn: &C,
    book_id: Uuid,
) -> AppResult<Vec<book_images::Model>> {
    Ok(book_images::Entity::find()
        .filter(book_images::Column::BookId.eq(book_id))
        .order_by_asc(book_images::Column::SortOrder)
        .all(conn)
        .await?)
}

pub async fn images_for_books<C: ConnectionTrait>(
    conn: &C,
    book_ids: &[Uuid],
) -> AppResult<Vec<book_images::Model>> {
    if book_ids.is_empty() {
        return Ok(Vec::new());
    }
    Ok(book_images::Entity::find()
        .filter(book_images::Column::BookId.is_in(book_ids.iter().copied()))
        .order_by_asc(book_images::Column::SortOrder)
        .all(conn)
        .await?)
}

pub async fn insert_image<C: ConnectionTrait>(
    conn: &C,
    image: book_images::ActiveModel,
) -> AppResult<book_images::Model> {
    Ok(image.insert(conn).await?)
}

pub async fn find_image<C: ConnectionTrait>(
    conn: &C,
    book_id: Uuid,
    image_id: Uuid,
) -> AppResult<Option<book_images::Model>> {
    Ok(book_images::Entity::find_by_id(image_id)
        .filter(book_images::Column::BookId.eq(book_id))
        .one(conn)
        .await?)
}

pub async fn count_images<C: ConnectionTrait>(conn: &C, book_id: Uuid) -> AppResult<u64> {
    Ok(book_images::Entity::find()
        .filter(book_images::Column::BookId.eq(book_id))
        .count(conn)
        .await?)
}

pub async fn next_sort_order<C: ConnectionTrait>(conn: &C, book_id: Uuid) -> AppResult<i16> {
    let last = book_images::Entity::find()
        .filter(book_images::Column::BookId.eq(book_id))
        .order_by_desc(book_images::Column::SortOrder)
        .one(conn)
        .await?;
    Ok(last.map_or(0, |image| image.sort_order + 1))
}

pub async fn clear_cover<C: ConnectionTrait>(conn: &C, book_id: Uuid) -> AppResult<()> {
    book_images::Entity::update_many()
        .col_expr(book_images::Column::IsCover, Expr::value(false))
        .filter(book_images::Column::BookId.eq(book_id))
        .filter(book_images::Column::IsCover.eq(true))
        .exec(conn)
        .await?;
    Ok(())
}

pub async fn promote_first_image<C: ConnectionTrait>(conn: &C, book_id: Uuid) -> AppResult<()> {
    if let Some(image) = book_images::Entity::find()
        .filter(book_images::Column::BookId.eq(book_id))
        .order_by_asc(book_images::Column::SortOrder)
        .one(conn)
        .await?
    {
        let mut active: book_images::ActiveModel = image.into();
        active.is_cover = Set(true);
        active.update(conn).await?;
    }
    Ok(())
}

pub async fn delete_image<C: ConnectionTrait>(
    conn: &C,
    image: book_images::Model,
) -> AppResult<()> {
    book_images::Entity::delete_by_id(image.id)
        .exec(conn)
        .await?;
    Ok(())
}
