/// Load environment variables from an explicit path, `ENV_FILE`, `.env.dev`, or `.env`.
pub fn load_env(explicit: Option<&str>) -> Result<(), String> {
    if let Some(path) = explicit.map(str::trim).filter(|value| !value.is_empty()) {
        dotenvy::from_filename(path)
            .map_err(|err| format!("could not load env file '{path}': {err}"))?;
        return Ok(());
    }
    if let Ok(path) = std::env::var("ENV_FILE").map(|value| value.trim().to_string()) {
        if !path.is_empty() {
            if let Err(err) = dotenvy::from_filename(&path) {
                eprintln!("warning: could not load ENV_FILE '{path}': {err}");
            }
            return Ok(());
        }
    }
    if dotenvy::from_filename(".env.dev").is_ok() || dotenvy::from_filename("../.env.dev").is_ok() {
        return Ok(());
    }
    dotenvy::dotenv().ok();
    Ok(())
}
