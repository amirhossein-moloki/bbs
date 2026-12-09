use std::collections::HashSet;

use sea_orm::{ConnectionTrait, DatabaseBackend, DatabaseConnection, Statement, TransactionTrait};
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::utils::text;

pub const AUTHORS: &str = "authors";
pub const TRANSLATORS: &str = "translators";
pub const PUBLISHERS: &str = "publishers";

const TABLES: [&str; 3] = [AUTHORS, TRANSLATORS, PUBLISHERS];
const MAX_NAME_CHARS: usize = 120;

#[derive(Debug, PartialEq, Eq)]
pub struct SeedReport {
    pub names: usize,
    pub inserted: u64,
}

fn parse(raw: &str) -> Vec<(String, String)> {
    let mut seen = HashSet::new();
    raw.lines()
        .filter_map(|line| {
            let name = text::display(line);
            if name.is_empty()
                || name.chars().count() > MAX_NAME_CHARS
                || name.chars().any(char::is_control)
            {
                return None;
            }
            let norm = text::normalize(&name);
            if norm.is_empty() || !seen.insert(norm.clone()) {
                return None;
            }
            Some((name, norm))
        })
        .collect()
}

/// Inserts reference names that do not already exist. Existing rows are never
/// modified, so user-contributed spellings survive later seed runs.
pub async fn seed(db: &DatabaseConnection, table: &str, raw: &str) -> AppResult<SeedReport> {
    if !TABLES.contains(&table) {
        return Err(AppError::Internal);
    }
    let names = parse(raw);
    let txn = db.begin().await?;
    let mut inserted = 0_u64;
    for (name, norm) in &names {
        let result = txn
            .execute(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                format!(
                    "INSERT INTO {table} (id, name, name_norm, created_by) \
                     VALUES ($1, $2, $3, NULL) \
                     ON CONFLICT (name_norm) DO NOTHING"
                ),
                [
                    Uuid::now_v7().into(),
                    name.clone().into(),
                    norm.clone().into(),
                ],
            ))
            .await?;
        inserted += result.rows_affected();
    }
    txn.commit().await?;
    Ok(SeedReport {
        names: names.len(),
        inserted,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_deduplicates_normalized_names() {
        let names = parse("كتابي\nکتابی\n\n  احمد   شاملو  \n");
        assert_eq!(
            names,
            vec![
                ("كتابي".to_string(), "کتابی".to_string()),
                ("احمد شاملو".to_string(), "احمد شاملو".to_string())
            ]
        );
    }

    #[test]
    fn skips_blank_overlong_and_control_names() {
        let overlong = "ا".repeat(MAX_NAME_CHARS + 1);
        assert!(parse(&format!("\n{overlong}\nنام\u{7}\n")).is_empty());
    }

    #[test]
    fn embedded_lists_are_complete_and_valid() {
        let lists = [
            (
                AUTHORS,
                include_str!("../../data/references/authors.txt"),
                2_500,
            ),
            (
                TRANSLATORS,
                include_str!("../../data/references/translators.txt"),
                800,
            ),
            (
                PUBLISHERS,
                include_str!("../../data/references/publishers.txt"),
                100,
            ),
        ];
        for (table, raw, minimum) in lists {
            let names = parse(raw);
            assert!(
                names.len() >= minimum,
                "{table} has only {} unique names",
                names.len()
            );
            assert!(names.iter().all(|(name, _)| !name.is_empty()));
        }
    }
}
