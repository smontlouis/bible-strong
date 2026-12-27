//! An optional shortcut that brings Bible Strong forward from any app.
//!
//! Off by default: a global shortcut takes its combination from every other app, so the reader
//! turns it on and chooses it in Settings › Keyboard shortcuts (`GlobalShortcutSection.desktop.tsx`).
//! The shell owns it: it keeps the combination in the key-value store (`desktop.globalShortcut`)
//! and registers it at launch, before any page loads, so the shortcut works as soon as the app
//! runs. A combination the system or another app already holds fails to register, and is refused.

use std::{str::FromStr, sync::Mutex};
use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::kv::{KvOp, KvStore};

pub const KV_KEY: &str = "desktop.globalShortcut";

/// The combination registered now, as the page sent it.
#[derive(Default)]
pub struct Registered(Mutex<Option<String>>);

/// Messages the page reads (`GlobalShortcutSection.desktop.tsx`).
const NEEDS_MODIFIER: &str = "GLOBAL_SHORTCUT_NEEDS_MODIFIER";
const INVALID: &str = "GLOBAL_SHORTCUT_INVALID";
const TAKEN: &str = "GLOBAL_SHORTCUT_TAKEN";

/// A combination such as `Super+Shift+KeyB`. It needs ⌘, Ctrl or Alt: a bare key or Shift and a
/// key would take a letter from every text field of the system.
pub fn parse(accelerator: &str) -> Result<Shortcut, &'static str> {
    let shortcut = Shortcut::from_str(accelerator).map_err(|_| INVALID)?;
    if !shortcut
        .mods
        .intersects(Modifiers::SUPER | Modifiers::CONTROL | Modifiers::ALT)
    {
        return Err(NEEDS_MODIFIER);
    }
    Ok(shortcut)
}

pub fn plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(|app, _shortcut, event| {
            if event.state() == ShortcutState::Pressed {
                crate::focus_main_window(app);
            }
        })
        .build()
}

/// Registers the stored combination at launch. One the system took since stays off, quietly:
/// the settings show it again for the reader to change.
pub fn start(app: &AppHandle) {
    app.manage(Registered::default());
    let stored = app.state::<KvStore>().get(KV_KEY).ok().flatten();
    if let Some(accelerator) = stored {
        match parse(&accelerator) {
            Ok(shortcut) if app.global_shortcut().register(shortcut).is_ok() => {
                *app.state::<Registered>().0.lock().unwrap() = Some(accelerator);
            }
            _ => log::warn!("global shortcut {accelerator} could not be registered"),
        }
    }
}

/// The stored combination, registered or not, and whether it is registered.
#[derive(serde::Serialize)]
pub struct State {
    shortcut: Option<String>,
    registered: bool,
}

#[tauri::command]
pub fn global_shortcut_get(
    registered: tauri::State<'_, Registered>,
    store: tauri::State<'_, KvStore>,
) -> Result<State, String> {
    let current = registered.0.lock().map_err(|e| e.to_string())?.clone();
    Ok(State {
        registered: current.is_some(),
        shortcut: current.or(store.get(KV_KEY)?),
    })
}

/// Replaces the combination, or clears it with `None`. The new one is registered before the old
/// one is let go of, so a refused combination leaves the reader's shortcut as it was.
#[tauri::command]
pub fn global_shortcut_set(
    app: AppHandle,
    registered: tauri::State<'_, Registered>,
    store: tauri::State<'_, KvStore>,
    shortcut: Option<String>,
) -> Result<(), String> {
    let mut current = registered.0.lock().map_err(|e| e.to_string())?;
    let manager = app.global_shortcut();
    let previous = current.as_deref().and_then(|value| parse(value).ok());
    let next = shortcut
        .as_deref()
        .map(parse)
        .transpose()
        .map_err(str::to_string)?;
    if next.is_some() && next == previous {
        return Ok(());
    }
    if let Some(next) = next {
        manager.register(next).map_err(|_| TAKEN.to_string())?;
    }
    if let Some(previous) = previous {
        let _ = manager.unregister(previous);
    }
    *current = shortcut.clone();
    store.apply(&[match shortcut {
        Some(value) => KvOp::Set {
            key: KV_KEY.into(),
            value,
        },
        None => KvOp::Remove { key: KV_KEY.into() },
    }])
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri_plugin_global_shortcut::Code;

    #[test]
    fn reads_the_combinations_the_page_sends() {
        let shortcut = parse("Super+Shift+KeyB").unwrap();
        assert_eq!(shortcut.mods, Modifiers::SUPER | Modifiers::SHIFT);
        assert_eq!(shortcut.key, Code::KeyB);
        assert_eq!(parse("Control+Alt+Digit1").unwrap().key, Code::Digit1);
        assert_eq!(parse("Alt+Space").unwrap().key, Code::Space);
        assert_eq!(parse("Control+F5").unwrap().key, Code::F5);
    }

    #[test]
    fn refuses_a_key_without_a_modifier_that_holds_it() {
        assert_eq!(parse("KeyB").unwrap_err(), NEEDS_MODIFIER);
        assert_eq!(parse("Shift+KeyB").unwrap_err(), NEEDS_MODIFIER);
        assert_eq!(parse("Super+Nope").unwrap_err(), INVALID);
    }
}
