use std::collections::VecDeque;
use std::fs::OpenOptions;
use std::io::Write;
use std::path::PathBuf;
use std::sync::Mutex;

static BACKEND_LOGS: Mutex<VecDeque<String>> = Mutex::new(VecDeque::new());

fn get_log_directory() -> PathBuf {
    if cfg!(target_os = "macos") {
        
        let home = std::env::var("HOME").unwrap_or_else(|_| "/tmp".to_string());
        PathBuf::from(home)
            .join("Library")
            .join("Logs")
            .join("HVH-PDF")
    } else if cfg!(target_os = "windows") {
        
        let appdata = std::env::var("APPDATA")
            .unwrap_or_else(|_| std::env::temp_dir().to_string_lossy().to_string());
        PathBuf::from(appdata).join("HVH-PDF").join("logs")
    } else {
        
        let home = std::env::var("HOME").unwrap_or_else(|_| "/tmp".to_string());
        PathBuf::from(home)
            .join(".config")
            .join("HVH-PDF")
            .join("logs")
    }
}

pub fn add_log(message: String) {
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs();

    let log_entry = format!("{}: {}", timestamp, message);

    {
        let mut logs = BACKEND_LOGS.lock().unwrap();
        logs.push_back(log_entry.clone());
        
        if logs.len() > 100 {
            logs.pop_front();
        }
    }

    write_to_log_file(&log_entry);

    let clean_message = message.trim_end_matches('\n').to_string();
    println!("{}", clean_message); 
}

fn write_to_log_file(log_entry: &str) {
    let log_dir = get_log_directory();
    if let Err(e) = std::fs::create_dir_all(&log_dir) {
        eprintln!("Failed to create log directory: {}", e);
        return;
    }

    let log_file = log_dir.join("tauri-backend.log");

    match OpenOptions::new().create(true).append(true).open(&log_file) {
        Ok(mut file) => {
            if let Err(e) = writeln!(file, "{}", log_entry) {
                eprintln!("Failed to write to log file: {}", e);
            }
        }
        Err(e) => {
            eprintln!("Failed to open log file {:?}: {}", log_file, e);
        }
    }
}

pub fn get_logs() -> Vec<String> {
    let logs = BACKEND_LOGS.lock().unwrap();
    logs.iter().cloned().collect()
}

#[tauri::command]
pub async fn get_tauri_logs() -> Result<Vec<String>, String> {
    Ok(get_logs())
}
