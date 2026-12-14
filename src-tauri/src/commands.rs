use std::path::Path;

use tauri::{AppHandle, Manager};

use crate::config::{self, AppConfig};
use crate::pages::{self, PageContent, PageNode};

fn config_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    app.path()
        .app_config_dir()
        .map_err(|error| format!("Could not open the settings: {error}"))
}

#[tauri::command]
pub fn get_workspace(app: AppHandle) -> Result<Option<String>, String> {
    let dir = config_dir(&app)?;
    let config = config::load_config(&dir)?;
    let Some(saved) = config.workspace.as_deref() else {
        return Ok(None);
    };
    match pages::canonicalize_workspace(Path::new(saved)) {
        Ok(canonical) => {
            let value = pages::path_to_string(&canonical)?;
            if saved != value {
                config::save_config(
                    &dir,
                    &AppConfig {
                        workspace: Some(value.clone()),
                    },
                )?;
            }
            Ok(Some(value))
        }
        Err(_) => {
            config::save_config(&dir, &AppConfig { workspace: None })?;
            Ok(None)
        }
    }
}

#[tauri::command]
pub fn set_workspace(app: AppHandle, path: String) -> Result<String, String> {
    let canonical = pages::canonicalize_workspace(Path::new(&path))?;
    let value = pages::path_to_string(&canonical)?;
    let dir = config_dir(&app)?;
    config::save_config(
        &dir,
        &AppConfig {
            workspace: Some(value.clone()),
        },
    )?;
    Ok(value)
}

#[tauri::command]
pub fn list_pages(workspace: String) -> Result<Vec<PageNode>, String> {
    pages::list_pages(Path::new(&workspace))
}

#[tauri::command]
pub fn read_page(workspace: String, path: String) -> Result<PageContent, String> {
    pages::read_page(Path::new(&workspace), &path)
}

#[tauri::command]
pub fn write_page(workspace: String, path: String, markdown: String) -> Result<(), String> {
    pages::write_page(Path::new(&workspace), &path, &markdown)
}

#[tauri::command]
pub fn create_page(
    workspace: String,
    parent: Option<String>,
    name: String,
) -> Result<PageNode, String> {
    pages::create_page(Path::new(&workspace), parent.as_deref(), &name)
}

#[tauri::command]
pub fn rename_page(workspace: String, path: String, name: String) -> Result<String, String> {
    pages::rename_page(Path::new(&workspace), &path, &name)
}

#[tauri::command]
pub fn delete_page(workspace: String, path: String) -> Result<(), String> {
    pages::delete_page(Path::new(&workspace), &path)
}
