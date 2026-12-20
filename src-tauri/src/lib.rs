mod ai;
mod db;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            db::init(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db::load_state,
            db::save_card,
            db::delete_card,
            db::log_review,
            db::save_category,
            db::batch_save_cards,
            db::record_group_completed,
            db::load_unmastered,
            db::export_json,
            db::import_json,
            ai::generate_cards,
            ai::query_knowledge
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
