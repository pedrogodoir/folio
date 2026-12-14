use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AppConfig {
    pub workspace: Option<String>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self { workspace: None }
    }
}

pub fn config_file(dir: &Path) -> PathBuf {
    dir.join("config.json")
}

pub fn load_config(dir: &Path) -> Result<AppConfig, String> {
    let path = config_file(dir);
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let text = fs::read_to_string(&path)
        .map_err(|error| format!("Could not read the settings: {error}"))?;
    serde_json::from_str(&text)
        .map_err(|error| format!("Could not read the settings: {error}"))
}

pub fn save_config(dir: &Path, config: &AppConfig) -> Result<(), String> {
    fs::create_dir_all(dir)
        .map_err(|error| format!("Could not save the settings: {error}"))?;
    let text = serde_json::to_string_pretty(config)
        .map_err(|error| format!("Could not save the settings: {error}"))?;
    let tmp = dir.join(".config.json.tmp");
    fs::write(&tmp, text)
        .map_err(|error| format!("Could not save the settings: {error}"))?;
    fs::rename(&tmp, config_file(dir))
        .map_err(|error| format!("Could not save the settings: {error}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch() -> PathBuf {
        use std::sync::atomic::{AtomicU64, Ordering};
        static N: AtomicU64 = AtomicU64::new(0);
        let n = N.fetch_add(1, Ordering::Relaxed);
        let path = std::env::temp_dir().join(format!("folio-config-{}-{n}", std::process::id()));
        fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn missing_config_is_empty() {
        let dir = scratch();
        assert_eq!(load_config(&dir).unwrap(), AppConfig::default());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn roundtrip() {
        let dir = scratch();
        save_config(
            &dir,
            &AppConfig {
                workspace: Some("/tmp/folio".to_string()),
            },
        )
        .unwrap();
        let loaded = load_config(&dir).unwrap();
        assert_eq!(loaded.workspace.as_deref(), Some("/tmp/folio"));
        assert!(!dir.join(".config.json.tmp").exists());
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn invalid_json_is_an_error() {
        let dir = scratch();
        fs::write(config_file(&dir), "{").unwrap();
        assert!(load_config(&dir).is_err());
        let _ = fs::remove_dir_all(&dir);
    }
}
