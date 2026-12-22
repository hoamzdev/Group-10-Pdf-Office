use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent};
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};
use tauri_plugin_window_state::StateFlags;

pub mod commands;
mod directory_drop;
mod state;
mod utils;

use commands::connection::apply_provisioning_if_present;
use commands::{
    add_opened_file, build_main_window, can_install_updates, check_for_update, clear_opened_files,
    download_and_install_update, file_disk_state, forward_files_to_window, get_app_version,
    get_backend_port, get_connection_config, get_desktop_os, get_opened_files, get_update_mode,
    is_default_pdf_handler, is_first_launch, open_files_in_new_window, open_in_new_window,
    pop_opened_files, pop_window_file_ids, print_pdf_file_native, proxy_local_pdf_request,
    release_window_watches, reset_setup_completion, restart_app, set_as_default_pdf_handler,
    set_connection_mode, set_update_mode, start_backend, target_window_label, unwatch_disk_paths,
    watch_disk_paths, MAIN_WINDOW_LABEL,
};
use state::connection_state::AppConnectionState;
use tauri_plugin_deep_link::DeepLinkExt;
use utils::{add_log, get_tauri_logs};

fn redact_deep_link_url(raw: &str) -> String {
    if let Ok(mut parsed) = tauri::Url::parse(raw) {
        let had_sensitive = parsed.query().is_some() || parsed.fragment().is_some();
        parsed.set_query(None);
        parsed.set_fragment(None);
        if had_sensitive {
            return format!("{} [redacted]", parsed);
        }
        return parsed.to_string();
    }
    let base = raw.split(['?', '#']).next().unwrap_or("");
    if base.len() < raw.len() {
        format!("{} [redacted]", base)
    } else {
        base.to_string()
    }
}

fn dispatch_deep_link(app: &AppHandle, url: &str) {
    add_log(format!(
        "🔗 Dispatching deep link: {}",
        redact_deep_link_url(url)
    ));
    let _ = app.emit("deep-link", url.to_string());

    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_focus();
        let _ = window.unminimize();
    }
}

fn parse_launch_files(args: &[String]) -> Vec<String> {
    args.iter()
        .skip(1)
        .filter(|arg| std::path::Path::new(arg).exists())
        .cloned()
        .collect()
}

fn is_app_url(url: &tauri::Url) -> bool {
    match url.scheme() {
        "tauri" | "about" | "blob" | "data" => true,
        "http" | "https" => matches!(
            url.host_str(),
            Some("tauri.localhost") | Some("localhost") | Some("127.0.0.1")
        ),
        _ => false,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {

    #[cfg(target_os = "linux")]
    if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
    }

    tauri::Builder::default()
    .plugin(

      tauri::plugin::Builder::<tauri::Wry, ()>::new("navigation-guard")
        .on_navigation(|_webview, url| {
          let allowed = is_app_url(url);
          if !allowed {
            add_log(format!("🚫 Blocked webview navigation to: {}", url));
          }
          allowed
        })
        .build()
    )
    .plugin(
      tauri_plugin_log::Builder::new()
        .level(log::LevelFilter::Info)
        .build()
    )
    .plugin(tauri_plugin_opener::init())
    .plugin(directory_drop::init())
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_http::init())
    .plugin(tauri_plugin_store::Builder::new().build())
    .plugin(tauri_plugin_deep_link::init())
    .plugin(tauri_plugin_notification::init())
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(
      tauri_plugin_window_state::Builder::default()
        .with_state_flags(StateFlags::all() & !StateFlags::DECORATIONS)
        .build()
    )
    .manage(AppConnectionState::default())
    .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {

      add_log(format!("📂 Second instance detected with args: {:?}", args));

      let files = parse_launch_files(&args);

      let label = target_window_label(app).unwrap_or_else(|| MAIN_WINDOW_LABEL.to_string());

      if !files.is_empty() {
        add_log(format!("📂 Forwarding {} file(s) to existing window '{}'", files.len(), label));
        forward_files_to_window(app, &label, files);
      } else if let Some(window) = app.get_webview_window(&label) {
        
        let _ = window.set_focus();
        let _ = window.unminimize();
      }
    }))
    .setup(|app| {
      add_log("🚀 Tauri app setup started".to_string());
      
      match tauri::webview_version() {
        Ok(version) => add_log(format!("🌐 WebView version {}", version)),
        Err(err) => add_log(format!("⚠️ Could not read the WebView version: {}", err)),
      }

      if let Err(err) = apply_provisioning_if_present(app.handle()) {
        add_log(format!("⚠️ Failed to apply provisioning file: {}", err));
        let handle = app.handle().clone();
        app.dialog()
          .message(format!(
            "HVH PDF could not apply your managed settings and cannot start.\n\n{err}\n\nContact your administrator to correct the provisioning file or restore access to the settings store, then restart HVH PDF."
          ))
          .title("HVH PDF — managed settings error")
          .kind(MessageDialogKind::Error)
          .show(move |_| handle.exit(1));
        
        return Ok(());
      }

      if let Err(err) = build_main_window(app.handle()) {
        add_log(format!("❌ Failed to build main window: {}", err));

        return Err(err.into());
      }

      let args: Vec<String> = std::env::args().collect();
      for path in parse_launch_files(&args) {
        add_log(format!("📂 Initial file from command line: {}", path));
        add_opened_file(path);
      }

      {
        let app_handle = app.handle();
        
        #[cfg(any(target_os = "linux", target_os = "windows"))]
        if let Err(err) = app_handle.deep_link().register_all() {
          add_log(format!("⚠️ Failed to register deep link handler: {}", err));
        }

        if let Ok(Some(urls)) = app_handle.deep_link().get_current() {
          let initial_handle = app_handle.clone();
          for url in urls {
            dispatch_deep_link(&initial_handle, url.as_str());
          }
        }

        let event_app_handle = app_handle.clone();
        app_handle.deep_link().on_open_url(move |event| {
          for url in event.urls() {
            dispatch_deep_link(&event_app_handle, url.as_str());
          }
        });
      }

      add_log("🔍 DEBUG: Setup completed".to_string());
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      start_backend,
      get_backend_port,
      get_opened_files,
      commands::file_drop::resolve_dropped_file_paths,
      commands::file_drop::install_drag_capture,
      commands::file_drop::log_drop_diagnostic,
      pop_opened_files,
      clear_opened_files,
      file_disk_state,
      commands::files::publish_processing_file,
      commands::file_lock::holds_writable_lock,
      commands::file_lock::write_locked_file,
      watch_disk_paths,
      unwatch_disk_paths,
      open_in_new_window,
      open_files_in_new_window,
      pop_window_file_ids,
      get_tauri_logs,
      get_connection_config,
      set_connection_mode,
      is_default_pdf_handler,
      set_as_default_pdf_handler,
      is_first_launch,
      reset_setup_completion,
      proxy_local_pdf_request,
      commands::ai_settings::get_ai_settings,
      commands::ai_settings::save_ai_settings,
      commands::ai_settings::delete_ai_settings,
      commands::ai_cli::ai_cli_login_start,
      commands::ai_cli::ai_cli_login_status,
      commands::ai_cli::ai_cli_open_login,
      commands::ai_cli::ai_cli_login_input,
      commands::ai_cli::ai_cli_login_cancel,
      commands::ai_cli::ai_cli_check,
      commands::ai_cli::ai_cli_models,
      commands::ai_cli::ai_cli_run,
      commands::ai_cli::ai_cli_cancel,
      commands::google_drive::google_drive_authorize,
      commands::google_drive::google_drive_refresh,
      get_desktop_os,
      print_pdf_file_native,
      can_install_updates,
      check_for_update,
      download_and_install_update,
      get_app_version,
      get_update_mode,
      set_update_mode,
      restart_app,
      commands::fonts::list_system_fonts,
      commands::fonts::read_system_font,
    ])
    .build(tauri::generate_context!())
    .expect("error while building tauri application")
    .run(|app_handle, event| {
      match event {
        RunEvent::ExitRequested { .. } => {
          add_log("🔄 App exit requested, cleaning up...".to_string());
          
          app_handle.cleanup_before_exit();
        }
        RunEvent::WindowEvent { event: WindowEvent::CloseRequested {.. }, label, .. } => {

          if let Some(window) = app_handle.get_webview_window(&label) {
            let off_app = window.url().map(|u| !is_app_url(&u)).unwrap_or(false);
            if off_app {
              add_log(format!("🚨 Webview '{}' is off-app, destroying window directly", label));
              let _ = window.destroy();
            }
          }
        }
        RunEvent::WindowEvent { event: WindowEvent::Destroyed, label, .. } => {
          release_window_watches(app_handle, &label);
        }
        RunEvent::WindowEvent { event: WindowEvent::DragDrop(drag_drop_event), label, .. } => {
          use tauri::DragDropEvent;
          if let DragDropEvent::Drop { paths, .. } = drag_drop_event {
            add_log(format!("📂 Files dropped on window '{}': {:?}", label, paths));
            let file_paths: Vec<String> = paths
              .iter()
              .filter_map(|p| p.to_str().map(|s| s.to_string()))
              .collect();

            if !file_paths.is_empty() {
              forward_files_to_window(app_handle, &label, file_paths);
            }
          }
        }
        #[cfg(target_os = "macos")]
        RunEvent::Opened { urls } => {
          use urlencoding::decode;

          add_log(format!("📂 Tauri file opened event: {:?}", urls));
          let file_paths: Vec<String> = urls
            .iter()
            .filter_map(|url| {
              let url_str = url.as_str();
              if !url_str.starts_with("file://") {
                return None;
              }
              let encoded = url_str.strip_prefix("file://").unwrap_or(url_str);
              
              match decode(encoded) {
                Ok(decoded) => Some(decoded.into_owned()),
                Err(e) => {
                  add_log(format!("⚠️ Failed to decode file path: {} - {}", encoded, e));
                  Some(encoded.to_string())
                }
              }
            })
            .collect();

          if !file_paths.is_empty() {
            
            let label = target_window_label(app_handle).unwrap_or_else(|| MAIN_WINDOW_LABEL.to_string());
            forward_files_to_window(app_handle, &label, file_paths);
          }
        }
        _ => {

        }
      }
    });
}

#[cfg(test)]
mod tests {
    use super::{is_app_url, redact_deep_link_url};

    fn allows(raw: &str) -> bool {
        is_app_url(&tauri::Url::parse(raw).expect("valid url"))
    }

    #[test]
    fn redacts_deep_link_query_and_fragment() {
        assert_eq!(
            redact_deep_link_url(
                "hvhpdf-local-client://auth/callback#type=sso-selfhosted&code=secret&nonce=n1"
            ),
            "hvhpdf-local-client://auth/callback [redacted]"
        );
        assert_eq!(
            redact_deep_link_url("hvhpdf-local-client://auth/callback?access_token=jwt123"),
            "hvhpdf-local-client://auth/callback [redacted]"
        );
        assert_eq!(
            redact_deep_link_url("hvhpdf-local-client://auth/callback"),
            "hvhpdf-local-client://auth/callback"
        );
    }

    #[test]
    fn allows_bundled_app_and_dev_server() {
        assert!(allows("tauri://localhost/index.html"));
        assert!(allows("http://tauri.localhost/"));
        assert!(allows("http://localhost:5173/"));
        assert!(allows("http://127.0.0.1:8080/api"));
        assert!(allows("about:blank"));
        assert!(allows("blob:http://localhost:5173/abc"));
        assert!(allows("data:text/html,hi"));
    }

    #[test]
    fn blocks_dropped_files() {
        
        assert!(!allows("file:///C:/Users/me/report.pdf"));
        assert!(!allows("file:///home/me/report.pdf"));
    }

    #[test]
    fn blocks_remote_origins() {
        assert!(!allows("https://example.com/"));
        assert!(!allows("http://evil.test/"));
        
        assert!(!allows("https://localhost.evil.test/"));
        assert!(!allows("https://nottauri.localhost.evil.test/"));
    }
}
