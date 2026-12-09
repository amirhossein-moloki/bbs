use std::sync::Arc;

use bss_api::config::Config;
use bss_api::db;
use bss_api::services::reference_seed::{self, AUTHORS, PUBLISHERS, TRANSLATORS};

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    let config = match Config::from_env() {
        Ok(config) => Arc::new(config),
        Err(err) => {
            eprintln!("configuration error: {err}");
            std::process::exit(1);
        }
    };
    let db = match db::connect(&config).await {
        Ok(db) => db,
        Err(err) => {
            eprintln!("database connection failed: {err}");
            std::process::exit(1);
        }
    };

    let lists = [
        (AUTHORS, include_str!("../../data/references/authors.txt")),
        (
            TRANSLATORS,
            include_str!("../../data/references/translators.txt"),
        ),
        (
            PUBLISHERS,
            include_str!("../../data/references/publishers.txt"),
        ),
    ];

    for (table, raw) in lists {
        match reference_seed::seed(&db, table, raw).await {
            Ok(report) => {
                let existing = report.names as u64 - report.inserted;
                println!(
                    "{table}: {} names, {} inserted, {} already present",
                    report.names, report.inserted, existing
                );
            }
            Err(err) => {
                eprintln!("{table}: seeding failed: {err:?}");
                std::process::exit(1);
            }
        }
    }
}
