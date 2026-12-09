pub use sea_orm_migration::prelude::*;

mod m20261208_000001_identity;
mod m20261208_000002_catalog;
mod m20261208_000003_lending;
mod m20261208_000004_payments;
mod m20261208_000005_ledgers;
mod m20261208_000006_trust;
mod m20261208_000007_communication;
mod m20261208_000008_settings;
mod m20261208_000009_book_bibliography;
mod m20261208_000010_book_references;

pub struct Migrator;

#[async_trait::async_trait]
impl MigratorTrait for Migrator {
    fn migrations() -> Vec<Box<dyn MigrationTrait>> {
        vec![
            Box::new(m20261208_000001_identity::Migration),
            Box::new(m20261208_000002_catalog::Migration),
            Box::new(m20261208_000003_lending::Migration),
            Box::new(m20261208_000004_payments::Migration),
            Box::new(m20261208_000005_ledgers::Migration),
            Box::new(m20261208_000006_trust::Migration),
            Box::new(m20261208_000007_communication::Migration),
            Box::new(m20261208_000008_settings::Migration),
            Box::new(m20261208_000009_book_bibliography::Migration),
            Box::new(m20261208_000010_book_references::Migration),
        ]
    }
}
