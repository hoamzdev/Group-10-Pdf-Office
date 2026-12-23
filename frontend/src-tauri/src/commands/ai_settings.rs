
use keyring::{Entry, Error};
use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

const FALLBACK_STORE_FILE: &str = "ai-settings.json";
const FALLBACK_STORE_KEY: &str = "ai_provider_settings";

fn entry() -> Result<Entry, String> {
    Entry::new("hvh-pdf-client", "ai-provider-settings")
        .map_err(|_| "Không truy cập được kho thông tin xác thực của hệ điều hành.".to_owned())
}

fn read_fallback(app: &AppHandle) -> Result<Option<String>, String> {
    let store = app
        .store(FALLBACK_STORE_FILE)
        .map_err(|_| "Không đọc được cấu hình AI từ bộ nhớ dự phòng.".to_owned())?;
    Ok(store
        .get(FALLBACK_STORE_KEY)
        .and_then(|value| value.as_str().map(str::to_owned)))
}

fn save_fallback(app: &AppHandle, settings: &str) -> Result<(), String> {
    let store = app
        .store(FALLBACK_STORE_FILE)
        .map_err(|_| "Không lưu được cấu hình AI vào bộ nhớ dự phòng.".to_owned())?;
    store.set(FALLBACK_STORE_KEY, serde_json::json!(settings));
    store
        .save()
        .map_err(|_| "Không lưu được cấu hình AI vào bộ nhớ dự phòng.".to_owned())
}

fn delete_fallback(app: &AppHandle) -> Result<(), String> {
    let store = app
        .store(FALLBACK_STORE_FILE)
        .map_err(|_| "Không xóa được cấu hình AI khỏi bộ nhớ dự phòng.".to_owned())?;
    store.delete(FALLBACK_STORE_KEY);
    store
        .save()
        .map_err(|_| "Không xóa được cấu hình AI khỏi bộ nhớ dự phòng.".to_owned())
}

#[tauri::command]
pub fn get_ai_settings(app: AppHandle) -> Result<Option<String>, String> {
    match entry().and_then(|e| match e.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(Error::NoEntry) => Ok(None),
        Err(_) => Err("Không đọc được cấu hình AI từ kho bảo mật.".to_owned()),
    }) {
        Ok(Some(value)) => Ok(Some(value)),
        Ok(None) => read_fallback(&app),
        Err(keyring_err) => {
            log::warn!("OS keyring unavailable when reading AI settings, falling back to app store");
            read_fallback(&app).map_err(|_| keyring_err)
        }
    }
}

#[tauri::command]
pub fn save_ai_settings(app: AppHandle, settings: String) -> Result<(), String> {
    if settings.len() > 8192 {
        return Err("Cấu hình AI quá lớn.".to_owned());
    }
    let parsed: serde_json::Value =
        serde_json::from_str(&settings).map_err(|_| "Cấu hình AI không hợp lệ.".to_owned())?;
    let provider = parsed["provider"].as_str().unwrap_or_default();
    let key = parsed["apiKey"].as_str().unwrap_or_default();
    let model = parsed["model"].as_str().unwrap_or_default();
    let valid_cli_model = !model.is_empty()
        && model.len() <= 128
        && model
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._:/-".contains(c));
    if provider != "antigravity"
        || !key.is_empty()
        || !valid_cli_model
    {
        return Err("Chọn nhà cung cấp và model hợp lệ cho CLI.".to_owned());
    }
    match entry().and_then(|e| {
        e.set_password(&settings)
            .map_err(|_| "Không lưu được cấu hình AI vào kho bảo mật.".to_owned())
    }) {
        Ok(()) => {
            let _ = delete_fallback(&app);
            Ok(())
        }
        Err(keyring_err) => {
            log::warn!("OS keyring unavailable when saving AI settings, falling back to app store");
            save_fallback(&app, &settings).map_err(|_| keyring_err)
        }
    }
}

#[tauri::command]
pub fn delete_ai_settings(app: AppHandle) -> Result<(), String> {
    let keyring_result = entry().and_then(|e| match e.delete_credential() {
        Ok(()) | Err(Error::NoEntry) => Ok(()),
        Err(_) => Err("Không xóa được cấu hình AI khỏi kho bảo mật.".to_owned()),
    });
    let fallback_result = delete_fallback(&app);
    match (keyring_result, fallback_result) {
        (Ok(()), _) | (_, Ok(())) => Ok(()),
        (Err(keyring_err), Err(_)) => Err(keyring_err),
    }
}
