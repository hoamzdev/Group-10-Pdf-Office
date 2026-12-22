
use portable_pty::{native_pty_system, Child as PtyChild, CommandBuilder, MasterPty, PtySize};
use serde::Serialize;
use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_store::StoreExt;

type LoginMap = HashMap<String, Arc<Mutex<Login>>>;
type RunMap = HashMap<String, Arc<Mutex<Child>>>;
static LOGINS: OnceLock<Mutex<LoginMap>> = OnceLock::new();
static RUNS: OnceLock<Mutex<RunMap>> = OnceLock::new();
static CANCELLED: OnceLock<Mutex<HashMap<String, Instant>>> = OnceLock::new();
struct Login {
    child: Box<dyn PtyChild + Send + Sync>,
    _master: Box<dyn MasterPty + Send>,
    writer: Arc<Mutex<Box<dyn Write + Send>>>,
    output: Arc<Mutex<Vec<u8>>>,
    _directory: tempfile::TempDir,
    started: Instant,
}

fn allowed(app: &AppHandle) -> Result<(), String> {
    let store = app
        .store("connection.json")
        .map_err(|_| "Không đọc được cấu hình ứng dụng.")?;
    if store
        .get("local_processing_only")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        return Err("Chế độ chỉ xử lý cục bộ đang chặn kết nối AI.".into());
    }
    Ok(())
}

fn bundled_binary(root: &Path, name: &str) -> Option<PathBuf> {
    let exe = if cfg!(windows) {
        format!("{name}.exe")
    } else {
        name.into()
    };
    let candidate = root.join("antigravity").join(&exe);
    candidate.is_file().then_some(candidate)
}

fn binary(app: &AppHandle, provider: &str) -> Result<PathBuf, String> {
    let name = match provider {
        "antigravity" => "agy",
        _ => return Err("CLI không được hỗ trợ.".into()),
    };
    if let Ok(resources) = app.path().resource_dir() {
        if let Some(path) = bundled_binary(&resources.join("ai-runtime"), name) {
            return Ok(path);
        }
    }
    if cfg!(debug_assertions) {
        if let Some(path) = bundled_binary(
            &PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("runtime/ai"),
            name,
        ) {
            return Ok(path);
        }
    } else {
        return Err(
            "Bộ kết nối AI đi kèm ứng dụng bị thiếu. Vui lòng cài lại phiên bản mới nhất.".into(),
        );
    }
    let paths = std::env::var_os("PATH").unwrap_or_default();
    let mut search: Vec<PathBuf> = std::env::split_paths(&paths).collect();
    if let Some(home) = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }) {
        let home = PathBuf::from(home);
        search.extend([
            home.join(".local/bin"),
            home.join("AppData/Local/agy/bin"),
            home.join("AppData/Roaming/npm"),
        ]);
    }
    if !cfg!(windows) {
        search.extend([
            PathBuf::from("/usr/local/bin"),
            PathBuf::from("/opt/homebrew/bin"),
        ]);
    }
    for dir in search {
        let candidate = dir.join(if cfg!(windows) {
            format!("{name}.exe")
        } else {
            name.into()
        });
        if candidate.is_file() {
            return Ok(candidate);
        }
    }
    Err(format!(
        "Bộ kết nối AI chưa được chuẩn bị ({name}). Chạy npm run desktop:prepare-ai trước khi khởi động bản dev."
    ))
}

fn capture(mut reader: impl Read, limit: usize) -> Vec<u8> {
    let mut output = Vec::new();
    let mut chunk = [0; 4096];
    while let Ok(size) = reader.read(&mut chunk) {
        if size == 0 {
            break;
        }
        let remaining = limit.saturating_sub(output.len());
        output.extend_from_slice(&chunk[..size.min(remaining)]);
    }
    output
}

fn command(executable: &Path) -> Command {
    #[cfg_attr(not(windows), allow(unused_mut))]
    let mut cmd = Command::new(executable);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000); 
    }
    cmd
}

fn run(
    executable: &Path,
    id: &str,
    args: &[String],
    prompt: Option<String>,
    timeout: u64,
) -> Result<String, String> {
    let dir = tempfile::tempdir().map_err(|_| "Không tạo được thư mục CLI tạm.")?;
    run_in_dir(executable, id, args, prompt, timeout, dir.path())
}

fn run_in_dir(
    executable: &Path,
    id: &str,
    args: &[String],
    prompt: Option<String>,
    timeout: u64,
    workdir: &Path,
) -> Result<String, String> {
    if id.is_empty() || id.len() > 100 {
        return Err("Mã yêu cầu không hợp lệ.".into());
    }
    if CANCELLED
        .get_or_init(Default::default)
        .lock()
        .map_err(|_| "CLI đang bận.")?
        .remove(id)
        .is_some()
    {
        return Err("Đã hủy yêu cầu CLI.".into());
    }
    let mut cmd = command(executable);
    cmd.args(args)
        .current_dir(workdir)
        .stdin(if prompt.is_some() {
            Stdio::piped()
        } else {
            Stdio::null()
        })
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd.spawn().map_err(|_| "Không khởi chạy được CLI.")?;
    let out = child.stdout.take().ok_or("Không đọc được CLI.")?;
    let err = child.stderr.take().ok_or("Không đọc được CLI.")?;
    let stdout = std::thread::spawn(move || capture(out, 4_000_001));
    let stderr = std::thread::spawn(move || capture(err, 16000));
    if let Some(text) = prompt {
        let mut stdin = child.stdin.take().ok_or("Không ghi được CLI.")?;
        std::thread::spawn(move || {
            let _ = stdin.write_all(text.as_bytes());
        });
    }
    let child = Arc::new(Mutex::new(child));
    let runs = RUNS.get_or_init(Default::default);
    {
        let mut entries = runs.lock().map_err(|_| "CLI đang bận.")?;
        if entries.len() >= 4 || entries.contains_key(id) {
            let _ = child.lock().map_err(|_| "CLI đang bận.")?.kill();
            return Err("CLI đang bận. Thử lại sau.".into());
        }
        entries.insert(id.into(), child.clone());
        
        if CANCELLED
            .get_or_init(Default::default)
            .lock()
            .map_err(|_| "CLI đang bận.")?
            .remove(id)
            .is_some()
        {
            let _ = child.lock().map_err(|_| "CLI đang bận.")?.kill();
        }
    }
    let start = Instant::now();
    let success = loop {
        let mut process = child.lock().map_err(|_| "CLI đang bận.")?;
        if let Some(status) = process
            .try_wait()
            .map_err(|_| "Không đọc được trạng thái CLI.")?
        {
            break status.success();
        }
        if start.elapsed() > Duration::from_secs(timeout) {
            let _ = process.kill();
            let _ = process.wait();
            break false;
        }
        drop(process);
        std::thread::sleep(Duration::from_millis(80));
    };
    runs.lock().map_err(|_| "CLI đang bận.")?.remove(id);
    let output = stdout.join().unwrap_or_default();
    let _ = stderr.join(); 
    if !success {
        return Err("CLI không hoàn tất. Kiểm tra đăng nhập, model, hạn mức hoặc kết nối.".into());
    }
    if output.len() > 4_000_000 {
        return Err("Phản hồi CLI quá lớn.".into());
    }
    Ok(String::from_utf8_lossy(&output).into_owned())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginStatus {
    active: bool,
    success: bool,
    output: String,
    auth_url: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliCheckResult {
    account: Option<String>,
    detail: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliModelOption {
    id: String,
    name: String,
}

fn valid_model_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 128
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || "._:/-".contains(c))
}

fn is_cli_log_line(line: &str) -> bool {
    let bytes = line.as_bytes();
    bytes.len() > 6
        && matches!(bytes[0], b'I' | b'W' | b'E' | b'F')
        && bytes[1..5].iter().all(|b| b.is_ascii_digit())
}

fn extract_account(output: &str) -> Option<String> {
    for token in output.split_whitespace() {
        let cleaned = token.trim_matches(|c: char| {
            matches!(c, '"' | '\'' | '<' | '>' | '(' | ')' | ',' | ';' | ':')
        });
        if let Some((user, domain)) = cleaned.split_once('@') {
            if !user.is_empty()
                && !domain.is_empty()
                && domain.contains('.')
                && !cleaned.contains("://")
            {
                return Some(cleaned.to_owned());
            }
        }
    }
    for raw in output.lines() {
        let line = raw.trim();
        if line.is_empty() || is_cli_log_line(line) {
            continue;
        }
        let lower = line.to_ascii_lowercase();
        for prefix in [
            "signed in as ",
            "logged in as ",
            "logged in using ",
            "account:",
            "user:",
            "email:",
        ] {
            if let Some(rest) = lower.strip_prefix(prefix) {
                let value = line[line.len() - rest.len()..].trim();
                if !value.is_empty() {
                    return Some(value.to_owned());
                }
            }
        }
        return Some(line.to_owned());
    }
    None
}

fn parse_cli_models(output: &str) -> Vec<CliModelOption> {
    let mut models = vec![CliModelOption {
        id: "default".into(),
        name: "Mặc định của CLI".into(),
    }];
    let mut seen = std::collections::HashSet::from(["default".to_string()]);
    for raw in output.lines() {
        let line = raw
            .trim()
            .trim_start_matches(|c: char| matches!(c, '-' | '*' | '•'))
            .trim();
        if line.is_empty() || is_cli_log_line(line) {
            continue;
        }
        let lower = line.to_ascii_lowercase();
        if lower.starts_with("available")
            || lower.starts_with("fetching")
            || lower.starts_with("model ")
            || lower == "models"
            || line.chars().all(|c| c == '-' || c == '=')
        {
            continue;
        }
        let Some(token) = line.split_whitespace().next() else {
            continue;
        };
        let id = token.trim_matches(|c: char| matches!(c, ',' | ':' | '(' | ')' | '`'));
        if !valid_model_id(id)
            || !(id.contains('-') || id.contains('.') || id.contains('/') || id.chars().any(|c| c.is_ascii_digit()))
        {
            continue;
        }
        if seen.insert(id.to_owned()) {
            let rest = line[token.len()..]
                .trim()
                .trim_start_matches(|c: char| matches!(c, '-' | ':' | '|'))
                .trim();
            let name = if rest.is_empty() || rest == id {
                id.to_owned()
            } else {
                format!("{id} ({rest})")
            };
            models.push(CliModelOption {
                id: id.to_owned(),
                name,
            });
        }
    }
    models
}

fn clean_terminal(raw: &[u8]) -> String {
    let text = String::from_utf8_lossy(raw);
    let mut chars = text.chars().peekable();
    let mut clean = String::new();
    while let Some(c) = chars.next() {
        if c == '\u{1b}' {
            match chars.next() {
                Some('[') => {
                    let mut final_byte = '\0';
                    for c in chars.by_ref() {
                        if ('@'..='~').contains(&c) {
                            final_byte = c;
                            break;
                        }
                    }
                    
                    if matches!(final_byte, 'H' | 'f' | 'E' | 'F')
                        && !clean.is_empty()
                        && !clean.ends_with('\n')
                    {
                        clean.push('\n');
                    }
                }
                Some(']') => {
                    let mut osc = String::new();
                    while let Some(c) = chars.next() {
                        if c == '\u{7}' {
                            break;
                        }
                        if c == '\u{1b}' && chars.peek() == Some(&'\\') {
                            chars.next();
                            break;
                        }
                        osc.push(c);
                    }
                    if let Some(url) = osc.strip_prefix("8;;https://") {
                        clean.push_str(&format!("\nhttps://{url}\n\n"));
                    }
                }
                _ => {}
            }
        } else if c == '\n' || c == '\t' || !c.is_control() {
            clean.push(c);
        }
    }
    clean
}

fn auth_url(output: &str) -> Option<String> {
    let mut joined = String::new();
    let mut url_line = false;
    let mut previous_width = 0;
    for line in output.lines() {
        let part = line.trim();
        let continuation = url_line
            && !part.is_empty()
            && !part.contains(char::is_whitespace)
            && (previous_width >= 200 || part.starts_with('&') || part.starts_with('%'))
            && part
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || "%?&=._~:/+#@!$()*;,\u{002d}".contains(c))
            && !part.starts_with("https://");
        if !continuation {
            joined.push('\n');
        }
        joined.push_str(part);
        url_line = part.contains("https://") || continuation;
        previous_width = part.chars().count();
    }
    joined
        .split_whitespace()
        .filter_map(|part| {
            let raw = part.trim_matches(|c: char| matches!(c, '"' | '\'' | '<' | '>' | '(' | ')'));
            let url = url::Url::parse(raw).ok()?;
            (url.scheme() == "https"
                && url.username().is_empty()
                && url.password().is_none()
                && matches!(
                    url.host_str(),
                    Some(
                        "accounts.google.com"
                            | "antigravity.google"
                            | "antigravity.google.com"
                    )
                ))
            .then(|| url.to_string())
        })
        .next_back()
}

#[tauri::command]
pub async fn ai_cli_login_start(
    app: AppHandle,
    window: tauri::Window,
    provider: String,
) -> Result<(), String> {
    allowed(&app)?;
    let executable = binary(&app, &provider)?;
    let key = window.label().to_owned();
    ai_cli_login_cancel(window.clone())?;
    let pair = native_pty_system()
        .openpty(PtySize {
            rows: 40,
            cols: 240,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|_| "Không mở được terminal đăng nhập.")?;
    let dir = tempfile::tempdir().map_err(|_| "Không tạo được thư mục CLI.")?;
    let mut cmd = CommandBuilder::new(executable);
    cmd.cwd(dir.path());
    cmd.args(["login", "--no-browser"]);
    cmd.env("NO_BROWSER", "true");
    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|_| "Không mở được CLI đăng nhập.")?;
    drop(pair.slave);
    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|_| "Không đọc được terminal.")?;
    let writer = Arc::new(Mutex::new(
        pair.master
            .take_writer()
            .map_err(|_| "Không ghi được terminal.")?,
    ));
    let output = Arc::new(Mutex::new(Vec::new()));
    let buffer = output.clone();
    let dsr_writer = writer.clone();
    std::thread::spawn(move || {
        let mut chunk = [0; 4096];
        let mut tail = Vec::with_capacity(3);
        while let Ok(size) = reader.read(&mut chunk) {
            if size == 0 {
                break;
            }
            let data = &chunk[..size];
            
            let mut probe = Vec::with_capacity(tail.len() + data.len());
            probe.extend_from_slice(&tail);
            probe.extend_from_slice(data);
            if probe.windows(4).any(|w| w == b"\x1b[6n") {
                if let Ok(mut w) = dsr_writer.lock() {
                    let _ = w.write_all(b"\x1b[1;1R");
                    let _ = w.flush();
                }
            }
            tail.clear();
            tail.extend_from_slice(&probe[probe.len().saturating_sub(3)..]);
            if let Ok(mut bytes) = buffer.lock() {
                bytes.extend_from_slice(data);
                if bytes.len() > 60000 {
                    let end = bytes.len() - 60000;
                    bytes.drain(..end);
                }
            }
        }
    });
    let login = Arc::new(Mutex::new(Login {
        child,
        _master: pair.master,
        writer,
        output,
        _directory: dir,
        started: Instant::now(),
    }));
    LOGINS
        .get_or_init(Default::default)
        .lock()
        .map_err(|_| "CLI đang bận.")?
        .insert(key, login.clone());
    std::thread::spawn(move || {
        
        for _ in 0..900 {
            std::thread::sleep(Duration::from_secs(1));
            let Ok(mut session) = login.lock() else { break };
            if session.child.try_wait().ok().flatten().is_some() {
                break;
            }
            if session.started.elapsed() >= Duration::from_secs(900) {
                let _ = session.child.kill();
                break;
            }
        }
    });
    Ok(())
}

#[tauri::command]
pub fn ai_cli_login_status(window: tauri::Window) -> Result<LoginStatus, String> {
    let entries = LOGINS
        .get_or_init(Default::default)
        .lock()
        .map_err(|_| "CLI đang bận.")?;
    let entry = entries
        .get(window.label())
        .ok_or("Chưa mở phiên đăng nhập.")?;
    let mut login = entry.lock().map_err(|_| "CLI đang bận.")?;
    let status = login
        .child
        .try_wait()
        .map_err(|_| "Không đọc được trạng thái CLI.")?;
    let output = clean_terminal(&login.output.lock().map_err(|_| "CLI đang bận.")?);
    Ok(LoginStatus {
        active: status.is_none(),
        success: status.is_some_and(|s| s.success()),
        auth_url: auth_url(&output),
        output,
    })
}

#[tauri::command]
pub fn ai_cli_open_login(app: AppHandle, window: tauri::Window) -> Result<(), String> {
    let status = ai_cli_login_status(window)?;
    let url = status.auth_url.ok_or("CLI chưa cung cấp link đăng nhập.")?;
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|_| "Không mở được trình duyệt.".to_owned())
}

#[tauri::command]
pub fn ai_cli_login_input(window: tauri::Window, code: String) -> Result<(), String> {
    if code.is_empty()
        || code.len() > 4000
        || code.chars().any(|c| c.is_whitespace() || c.is_control())
    {
        return Err("Mã xác thực không hợp lệ.".into());
    }
    let entries = LOGINS
        .get_or_init(Default::default)
        .lock()
        .map_err(|_| "CLI đang bận.")?;
    let entry = entries
        .get(window.label())
        .ok_or("Chưa mở phiên đăng nhập.")?;
    let mut login = entry.lock().map_err(|_| "CLI đang bận.")?;
    if login
        .child
        .try_wait()
        .map_err(|_| "Không đọc được CLI.")?
        .is_some()
    {
        return Err("Phiên đăng nhập đã kết thúc.".into());
    }
    let mut writer = login.writer.lock().map_err(|_| "CLI đang bận.")?;
    writer
        .write_all(format!("{code}\r").as_bytes())
        .and_then(|_| writer.flush())
        .map_err(|_| "Không gửi được mã xác thực.")?;
    Ok(())
}

#[tauri::command]
pub fn ai_cli_login_cancel(window: tauri::Window) -> Result<(), String> {
    if let Some(login) = LOGINS
        .get_or_init(Default::default)
        .lock()
        .map_err(|_| "CLI đang bận.")?
        .remove(window.label())
    {
        let _ = login.lock().map_err(|_| "CLI đang bận.")?.child.kill();
    }
    Ok(())
}

#[tauri::command]
pub fn ai_cli_cancel(id: String) -> Result<(), String> {
    if id.is_empty() || id.len() > 100 {
        return Err("Mã yêu cầu không hợp lệ.".into());
    }
    let runs = RUNS
        .get_or_init(Default::default)
        .lock()
        .map_err(|_| "CLI đang bận.")?;
    if let Some(child) = runs.get(&id) {
        let _ = child.lock().map_err(|_| "CLI đang bận.")?.kill();
    } else {
        let mut pending = CANCELLED
            .get_or_init(Default::default)
            .lock()
            .map_err(|_| "CLI đang bận.")?;
        pending.retain(|_, at| at.elapsed() < Duration::from_secs(300));
        if pending.len() < 256 {
            pending.insert(id, Instant::now());
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn ai_cli_check(app: AppHandle, provider: String) -> Result<CliCheckResult, String> {
    allowed(&app)?;
    let executable = binary(&app, &provider)?;
    tauri::async_runtime::spawn_blocking(move || {
        let args = vec!["login".into(), "--status".into()];
        let raw = run(
            &executable,
            &format!("check-{}", rand::random::<u64>()),
            &args,
            None,
            15,
        )?;
        let detail = clean_terminal(raw.as_bytes()).trim().to_owned();
        let account = extract_account(&detail);
        Ok(CliCheckResult { account, detail })
    })
    .await
    .map_err(|_| "Không kiểm tra được CLI.")?
}

#[tauri::command]
pub async fn ai_cli_models(app: AppHandle, provider: String) -> Result<Vec<CliModelOption>, String> {
    allowed(&app)?;
    let executable = binary(&app, &provider)?;
    tauri::async_runtime::spawn_blocking(move || {
        let raw = run(
            &executable,
            &format!("models-{}", rand::random::<u64>()),
            &["models".into()],
            None,
            15,
        )?;
        let clean = clean_terminal(raw.as_bytes());
        Ok(parse_cli_models(&clean))
    })
    .await
    .map_err(|_| "Không tải được danh sách model từ CLI.")?
}

fn parse_stream_json_result(raw: &str) -> Result<String, String> {
    let result = raw
        .lines()
        .filter_map(|line| serde_json::from_str::<serde_json::Value>(line).ok())
        .find(|value| value["event"] == "result")
        .ok_or("CLI không trả JSON hợp lệ.")?;
    let payload = &result["result"];
    if payload["status"] != "SUCCESS" {
        return Err("CLI không hoàn tất yêu cầu. Kiểm tra phiên đăng nhập và hạn mức.".into());
    }
    payload["response"]
        .as_str()
        .map(str::to_owned)
        .ok_or("CLI không có câu trả lời.".into())
}

#[tauri::command]
pub async fn ai_cli_run(
    app: AppHandle,
    provider: String,
    model: String,
    effort: Option<String>,
    prompt: String,
    id: String,
    pdf_base64: Option<String>,
) -> Result<String, String> {
    allowed(&app)?;
    let executable = binary(&app, &provider)?;
    let normalized_effort = effort
        .as_deref()
        .map(str::trim)
        .filter(|e| !e.is_empty() && *e != "default")
        .map(str::to_owned);
    if let Some(ref e) = normalized_effort {
        if !matches!(e.as_str(), "low" | "medium" | "high" | "xhigh") {
            return Err("Mức suy luận không hợp lệ.".into());
        }
    }
    if prompt.is_empty()
        || prompt.len() > 1_500_000
        || !valid_model_id(&model)
    {
        return Err("Yêu cầu CLI không hợp lệ.".into());
    }
    let pdf_bytes = match pdf_base64 {
        Some(encoded) if !encoded.is_empty() => {
            use base64::Engine;
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(encoded.as_bytes())
                .map_err(|_| "Dữ liệu PDF không hợp lệ.")?;
            if bytes.is_empty() || bytes.len() > 100 * 1024 * 1024 {
                return Err("File PDF vượt quá giới hạn 100 MB.".into());
            }
            Some(bytes)
        }
        _ => None,
    };
    tauri::async_runtime::spawn_blocking(move || {
        let dir = tempfile::tempdir().map_err(|_| "Không tạo được thư mục CLI tạm.")?;
        let mut final_prompt = prompt;
        let settings = if let Some(bytes) = pdf_bytes {
            let pdf_path = dir.path().join("doc.pdf");
            std::fs::write(&pdf_path, &bytes)
                .map_err(|_| "Không ghi được file PDF tạm.")?;
            let path_display = pdf_path.to_string_lossy().replace('\\', "/");
            final_prompt = format!(
                "Tài liệu PDF hiện tại nằm tại: {path_display}\nHãy dùng tool read_file để đọc trực tiếp file PDF này (ưu tiên ContentLayers: [\"page_text\"] để đọc nhanh/tiết kiệm token cho văn bản dài; dùng thêm \"page_image\" khi cần xem ảnh, biểu đồ, bảng phức tạp hoặc trang scan). Không truy cập file nào khác.\n\n{final_prompt}"
            );
            "{\"allowNonWorkspaceAccess\":false,\"permissions\":{\"allow\":[\"read_file(*)\"],\"ask\":[],\"deny\":[\"write_file(*)\",\"command(*)\",\"read_url(*)\",\"execute_url(*)\",\"mcp(*)\"]}}"
        } else {
            "{\"allowNonWorkspaceAccess\":false,\"toolPermission\":\"strict\",\"permissions\":{\"allow\":[],\"ask\":[],\"deny\":[\"read_file(*)\",\"write_file(*)\",\"command(*)\",\"read_url(*)\",\"execute_url(*)\",\"mcp(*)\"]}}"
        };
        let mut args: Vec<String> = [
            "--input-format",
            "stream-json",
            "--output-format",
            "stream-json",
            "--sandbox",
            "--disable-slash-commands",
            "--print-timeout",
            "240s",
            "--add-dir",
        ]
        .iter()
        .map(|s| (*s).into())
        .collect();
        args.push(dir.path().to_string_lossy().into_owned());
        args.extend(["--settings".into(), settings.into()]);
        if model != "default" {
            args.extend(["--model".into(), model]);
        }
        if let Some(level) = normalized_effort {
            args.extend(["--effort".into(), level]);
        }
        
        let payload = serde_json::json!({
            "event": "user",
            "message": {
                "role": "user",
                "content": final_prompt,
            }
        });
        let stdin_payload = format!("{payload}\n");
        let raw = run_in_dir(&executable, &id, &args, Some(stdin_payload), 250, dir.path())?;
        parse_stream_json_result(&raw)
    }).await.map_err(|_| "Không chạy được CLI.")?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn finds_bundled_executables_without_path_or_node() {
        let dir = tempfile::tempdir().unwrap();
        let exe = if cfg!(windows) { "agy.exe" } else { "agy" };
        let file = dir.path().join("antigravity").join(exe);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(&file, b"bundled").unwrap();
        assert_eq!(bundled_binary(dir.path(), "agy"), Some(file));
        assert_eq!(bundled_binary(dir.path(), "other"), None);
    }
    #[test]
    fn login_links_are_restricted_and_ansi_is_removed() {
        let text = clean_terminal(b"\x1b[32mSign in\x1b[0m\n\x1b]8;;https://accounts.google.com/o/oauth2/auth?state=abc\x07Open\x1b]8;;\x07");
        assert!(!text.contains('\u{1b}'));
        assert_eq!(
            auth_url(&text).as_deref(),
            Some("https://accounts.google.com/o/oauth2/auth?state=abc")
        );
        assert!(auth_url("https://accounts.google.com.evil.test/login").is_none());
        assert!(auth_url("https://evil@accounts.google.com/login").is_none());
        assert_eq!(
            auth_url(
                "https://accounts.google.com/o/oauth2/auth?client_id=abc\n&state=xyz\nEnter code:"
            )
            .as_deref(),
            Some("https://accounts.google.com/o/oauth2/auth?client_id=abc&state=xyz")
        );
    }
    #[test]
    fn queued_inference_can_be_cancelled_before_process_spawn() {
        let id = "cancel-before-spawn-test";
        ai_cli_cancel(id.into()).unwrap();
        assert_eq!(
            run(Path::new("unsupported"), id, &[], None, 1).unwrap_err(),
            "Đã hủy yêu cầu CLI."
        );
    }
    #[test]
    fn conpty_cursor_moves_separate_auth_url_from_prompt() {
        let text = clean_terminal(
            b"\x1b[1;1Hhttps://accounts.google.com/o/oauth2/auth?state=xyz\x1b[2;1HPaste code:",
        );
        assert_eq!(
            auth_url(&text).as_deref(),
            Some("https://accounts.google.com/o/oauth2/auth?state=xyz")
        );
    }
    #[test]
    fn extracts_account_and_models_from_cli_output() {
        assert_eq!(
            extract_account("W1213 10:00:00.000 1 log.go:1] warn\nSigned in as user@example.com\n").as_deref(),
            Some("user@example.com")
        );
        let parsed = parse_cli_models("Available models:\n- gemini-2.5-pro (recommended)\n  claude-sonnet-4-5\n");
        assert_eq!(parsed.len(), 3);
        assert_eq!(parsed[0].id, "default");
        assert_eq!(parsed[1].id, "gemini-2.5-pro");
        assert_eq!(parsed[2].id, "claude-sonnet-4-5");
    }
    #[test]
    fn parses_stream_json_result_event() {
        let raw = concat!(
            "{\"event\":\"init\",\"conversation_id\":\"abc\"}\n",
            "{\"event\":\"step_update\",\"step_update\":{\"step_type\":\"agent_response\",\"text_delta\":\"OK\"}}\n",
            "{\"event\":\"result\",\"result\":{\"status\":\"SUCCESS\",\"response\":\"OK\\n\"}}\n"
        );
        assert_eq!(parse_stream_json_result(raw).unwrap(), "OK\n");
        let err_raw = "{\"event\":\"result\",\"result\":{\"status\":\"ERROR\",\"response\":\"\"}}\n";
        assert!(parse_stream_json_result(err_raw).is_err());
    }
}
