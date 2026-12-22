use crate::commands::files::add_opened_file;
use crate::utils::add_log;
use std::collections::HashMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

pub const MAIN_WINDOW_LABEL: &str = "main";

static NEXT_WINDOW_ID: AtomicU32 = AtomicU32::new(2);

static PENDING_FILE_IDS: Mutex<Option<HashMap<String, Vec<String>>>> = Mutex::new(None);

fn next_window_label() -> String {
    let id = NEXT_WINDOW_ID.fetch_add(1, Ordering::SeqCst);
    format!("main-{}", id)
}

fn queue_file_ids(label: &str, ids: Vec<String>) {
    let mut guard = PENDING_FILE_IDS.lock().unwrap();
    let map = guard.get_or_insert_with(HashMap::new);
    map.entry(label.to_string()).or_default().extend(ids);
}

#[cfg(target_os = "macos")]
const TRAFFIC_LIGHT_INSET: (f64, f64) = (13.0, 18.0);

pub fn build_main_window(app: &AppHandle) -> Result<WebviewWindow, String> {
    let builder = WebviewWindowBuilder::new(app, MAIN_WINDOW_LABEL, WebviewUrl::App("/".into()))
        .title("HVH PDF")
        .inner_size(1280.0, 800.0)

        .min_inner_size(1030.0, 600.0)
        .resizable(true)
        .disable_drag_drop_handler();

    #[cfg(target_os = "windows")]
    let builder = builder
        .additional_browser_args("--enable-features=CertVerifierBuiltinFeature")
        .decorations(false);

    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(
            TRAFFIC_LIGHT_INSET.0,
            TRAFFIC_LIGHT_INSET.1,
        ));

    builder.build().map_err(|e| e.to_string())
}

fn build_window(app: &AppHandle, label: &str, url: &str) -> Result<WebviewWindow, String> {
    let builder = WebviewWindowBuilder::new(app, label, WebviewUrl::App(url.into()))
        .title("HVH PDF")
        .inner_size(1280.0, 800.0)

        .min_inner_size(1030.0, 600.0)
        .resizable(true)

        .disable_drag_drop_handler();

    #[cfg(target_os = "windows")]
    let builder = builder
        .additional_browser_args("--enable-features=CertVerifierBuiltinFeature")

        .decorations(false);

    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(
            TRAFFIC_LIGHT_INSET.0,
            TRAFFIC_LIGHT_INSET.1,
        ));

    builder.build().map_err(|e| e.to_string())
}

async fn run_on_main_thread_result<F, R>(app: &AppHandle, work: F) -> Result<R, String>
where
    F: FnOnce() -> R + Send + 'static,
    R: Send + 'static,
{
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.run_on_main_thread(move || {
        let _ = tx.send(work());
    })
    .map_err(|e| e.to_string())?;
    rx.await.map_err(|e| e.to_string())
}

fn spawn_new_window(app: &AppHandle, paths: Vec<String>) -> Result<String, String> {
    let label = next_window_label();

    for path in &paths {
        add_opened_file(path.clone());
    }

    match build_window(app, &label, "/") {
        Ok(window) => {
            add_log(format!(
                "🪟 Spawned new window '{}' with {} initial file(s)",
                label,
                paths.len()
            ));

            if !paths.is_empty() {
                let _ = window.emit_to(label.as_str(), "files-changed", ());
            }
            Ok(label)
        }
        Err(err) => {
            add_log(format!(
                "❌ Failed to spawn new window '{}': {}",
                label, err
            ));
            Err(err)
        }
    }
}

#[tauri::command]
pub async fn open_in_new_window(app: AppHandle, paths: Vec<String>) -> Result<String, String> {
    let valid_paths: Vec<String> = paths
        .into_iter()
        .filter(|p| {
            let exists = std::path::Path::new(p).exists();
            if !exists {
                add_log(format!(
                    "⚠️ Ignoring non-existent path for new window: {}",
                    p
                ));
            }
            exists
        })
        .collect();

    let app_clone = app.clone();
    run_on_main_thread_result(&app, move || spawn_new_window(&app_clone, valid_paths)).await?
}

#[tauri::command]
pub async fn open_files_in_new_window(
    app: AppHandle,
    file_ids: Vec<String>,
) -> Result<String, String> {
    let label = next_window_label();
    let app_clone = app.clone();
    run_on_main_thread_result(&app, move || {
        build_window(&app_clone, &label, "/").map(|window| {
            let count = file_ids.len();

            queue_file_ids(&label, file_ids);
            add_log(format!(
                "🪟 Spawned new window '{}' for {} stored file(s)",
                label, count
            ));

            let _ = window.emit_to(label.as_str(), "window-files-ready", ());
            label.clone()
        })
    })
    .await?
}

#[tauri::command]
pub async fn pop_window_file_ids(window: WebviewWindow) -> Result<Vec<String>, String> {
    let label = window.label().to_string();
    let ids = {
        let mut guard = PENDING_FILE_IDS.lock().unwrap();
        guard
            .as_mut()
            .and_then(|map| map.remove(&label))
            .unwrap_or_default()
    };
    if !ids.is_empty() {
        add_log(format!(
            "📂 Returning {} stored file id(s) for window '{}'",
            ids.len(),
            label
        ));
    }
    Ok(ids)
}

pub fn target_window_label(app: &AppHandle) -> Option<String> {
    let windows = app.webview_windows();
    if let Some((label, _)) = windows
        .iter()
        .find(|(_, w)| w.is_focused().unwrap_or(false))
    {
        return Some(label.clone());
    }
    if windows.contains_key(MAIN_WINDOW_LABEL) {
        return Some(MAIN_WINDOW_LABEL.to_string());
    }
    windows.keys().next().cloned()
}

pub fn forward_files_to_window(app: &AppHandle, label: &str, paths: Vec<String>) {
    for path in &paths {
        add_opened_file(path.clone());
    }
    if let Some(window) = app.get_webview_window(label) {
        let _ = app.emit_to(label, "files-changed", ());
        let _ = window.set_focus();
        let _ = window.unminimize();
    } else {
        
        let _ = app.emit("files-changed", ());
    }
}
