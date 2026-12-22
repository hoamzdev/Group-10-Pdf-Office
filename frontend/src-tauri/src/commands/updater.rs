use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::UpdaterExt;

use crate::commands::connection::{read_update_mode, UpdateMode};
use crate::utils::add_log;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    
    pub version: String,
    
    pub current_version: String,
    
    pub release_notes: Option<String>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    
    pub downloaded: u64,
    
    pub total: Option<u64>,
    
    pub percent: f64,
}

#[tauri::command]
pub async fn check_for_update(app: AppHandle) -> Result<Option<UpdateInfo>, String> {

    if read_update_mode(&app) == UpdateMode::Disabled {
        add_log("🔕 Update check skipped — update mode is disabled".to_string());
        return Ok(None);
    }

    add_log("🔍 Checking for updates...".to_string());

    let current_version = app.package_info().version.to_string();

    let updater = match app.updater() {
        Ok(u) => u,
        Err(e) => {
            add_log(format!(
                "⚠️ Updater not available (plugin not configured?): {}",
                e
            ));
            return Ok(None);
        }
    };

    match updater.check().await {
        Ok(Some(update)) => {
            add_log(format!(
                "✅ Update available: {} → {}",
                current_version, update.version
            ));
            Ok(Some(UpdateInfo {
                version: update.version.clone(),
                current_version,
                release_notes: update.body.clone(),
            }))
        }
        Ok(None) => {
            add_log("✅ App is up to date".to_string());
            Ok(None)
        }
        Err(e) => {

            add_log(format!("⚠️ Update check failed: {}", e));
            Ok(None)
        }
    }
}

#[tauri::command]
pub async fn download_and_install_update(app: AppHandle) -> Result<(), String> {
    add_log("📥 Starting update download and install...".to_string());

    let updater = app.updater().map_err(|e| {
        let msg = format!("Updater plugin unavailable: {}", e);
        add_log(format!("⚠️ {}", msg));
        msg
    })?;

    let update = updater
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "No update is currently available".to_string())?;

    add_log(format!("📥 Downloading version {}...", update.version));

    let downloaded = Arc::new(Mutex::new(0u64));
    let app_progress = app.clone();
    let app_finish = app.clone();

    update
        .download_and_install(
            move |chunk_length, content_length| {
                let mut dl = downloaded.lock().unwrap_or_else(|e| e.into_inner());
                *dl += chunk_length as u64;
                let current = *dl;
                let percent = content_length
                    .map(|total| (current as f64 / total as f64) * 100.0)
                    .unwrap_or(0.0);

                let _ = app_progress.emit(
                    "update-download-progress",
                    UpdateProgress {
                        downloaded: current,
                        total: content_length,
                        percent,
                    },
                );
            },
            move || {
                add_log("✅ Download finished, applying update...".to_string());
                let _ = app_finish.emit("update-download-finished", ());
            },
        )
        .await
        .map_err(|e| {
            let msg = format!("Update installation failed: {}", e);
            add_log(format!("❌ {}", msg));
            msg
        })?;

    add_log("✅ Update installed — waiting for restart".to_string());
    let _ = app.emit("update-ready-to-restart", ());

    Ok(())
}

#[tauri::command]
pub fn restart_app(app: AppHandle) {
    add_log("🔄 Restarting app to apply update...".to_string());
    app.restart();
}

#[tauri::command]
pub fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct CanInstallResult {

    pub can_install: bool,

    pub reason: Option<String>,

    pub install_dir: Option<String>,
}

#[tauri::command]
pub fn can_install_updates() -> CanInstallResult {
    #[cfg(not(target_os = "windows"))]
    {
        CanInstallResult {
            can_install: true,
            reason: None,
            install_dir: None,
        }
    }

    #[cfg(target_os = "windows")]
    {
        let exe = match std::env::current_exe() {
            Ok(p) => p,
            Err(e) => {
                add_log(format!("⚠️ can_install_updates: current_exe failed: {}", e));
                return CanInstallResult {
                    can_install: false,
                    reason: Some("install_dir_unknown".to_string()),
                    install_dir: None,
                };
            }
        };
        let parent = match exe.parent() {
            Some(p) => p.to_path_buf(),
            None => {
                return CanInstallResult {
                    can_install: false,
                    reason: Some("install_dir_unknown".to_string()),
                    install_dir: None,
                };
            }
        };

        let dir_display = parent.display().to_string();
        let probe = parent.join(".hvh-auto-update-probe.tmp");
        match std::fs::File::create(&probe) {
            Ok(_) => {
                let _ = std::fs::remove_file(&probe);
                add_log(format!("✅ can_install_updates: writable: {}", dir_display));
                CanInstallResult {
                    can_install: true,
                    reason: None,
                    install_dir: Some(dir_display),
                }
            }
            Err(e) => {
                add_log(format!(
                    "⚠️ can_install_updates: install dir not writable ({}): {}",
                    dir_display, e
                ));
                CanInstallResult {
                    can_install: false,
                    reason: Some("install_dir_not_writable".to_string()),
                    install_dir: Some(dir_display),
                }
            }
        }
    }
}
