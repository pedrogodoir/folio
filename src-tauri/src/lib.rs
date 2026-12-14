mod commands;
mod config;
mod pages;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_workspace,
            commands::set_workspace,
            commands::list_pages,
            commands::read_page,
            commands::write_page,
            commands::create_page,
            commands::rename_page,
            commands::delete_page,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
