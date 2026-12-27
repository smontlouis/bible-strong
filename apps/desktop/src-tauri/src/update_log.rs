//! A plain log of the self-updater, so that a failed update leaves a trace the user can send:
//! `~/Library/Logs/<identifier>/updates.log` on macOS, the app's log folder elsewhere.

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager};

/// Past this size the log starts again, so that it never grows without end.
const MAX_BYTES: u64 = 256 * 1024;

/// Appends one line, prefixed with the Unix time in seconds and the app's version.
#[tauri::command]
pub fn update_log(app: AppHandle, line: String) -> Result<(), String> {
    let dir = app
        .path()
        .app_log_dir()
        .map_err(|error| error.to_string())?;
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    let path = dir.join("updates.log");
    if fs::metadata(&path)
        .map(|meta| meta.len() > MAX_BYTES)
        .unwrap_or(false)
    {
        let _ = fs::remove_file(&path);
    }
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or_default();
    let version = &app.package_info().version;
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|error| error.to_string())?;
    writeln!(file, "{seconds} v{version} {}", line.replace('\n', " "))
        .map_err(|error| error.to_string())
}
