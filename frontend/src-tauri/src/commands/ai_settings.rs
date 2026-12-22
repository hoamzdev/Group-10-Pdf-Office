
use keyring::{Entry, Error};

fn entry() -> Result<Entry, String> {
    Entry::new("hvh-pdf-client", "ai-provider-settings")
        .map_err(|_| "Không truy cập được kho thông tin xác thực của hệ điều hành.".to_owned())
}

#[tauri::command]
pub fn get_ai_settings() -> Result<Option<String>, String> {
    match entry()?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(Error::NoEntry) => Ok(None),
        Err(_) => Err("Không đọc được cấu hình AI từ kho bảo mật.".to_owned()),
    }
}

#[tauri::command]
pub fn save_ai_settings(settings: String) -> Result<(), String> {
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
    entry()?
        .set_password(&settings)
        .map_err(|_| "Không lưu được API key vào kho bảo mật.".to_owned())
}

#[tauri::command]
pub fn delete_ai_settings() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(Error::NoEntry) => Ok(()),
        Err(_) => Err("Không xóa được API key khỏi kho bảo mật.".to_owned()),
    }
}
