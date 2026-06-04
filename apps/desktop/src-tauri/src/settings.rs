use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub notifications: NotificationSettings,
    #[serde(default)]
    pub appearance: AppearanceSettings,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            notifications: NotificationSettings::default(),
            appearance: AppearanceSettings::default(),
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppearanceSettings {
    pub theme: String,
}

impl Default for AppearanceSettings {
    fn default() -> Self {
        Self {
            theme: "light".into(),
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationSettings {
    pub waiting: bool,
    pub completed: bool,
    pub failed: bool,
}

impl Default for NotificationSettings {
    fn default() -> Self {
        Self {
            waiting: true,
            completed: true,
            failed: true,
        }
    }
}

#[derive(Clone, Default)]
pub struct SettingsStore {
    settings: Arc<Mutex<AppSettings>>,
}

impl SettingsStore {
    pub fn get(&self) -> AppSettings {
        self.settings
            .lock()
            .expect("settings store lock was poisoned")
            .clone()
    }

    pub fn update(&self, settings: AppSettings) -> AppSettings {
        *self
            .settings
            .lock()
            .expect("settings store lock was poisoned") = settings;
        self.get()
    }
}

#[tauri::command]
pub fn get_app_settings(store: tauri::State<'_, SettingsStore>) -> AppSettings {
    store.get()
}

#[tauri::command]
pub fn update_app_settings(
    settings: AppSettings,
    store: tauri::State<'_, SettingsStore>,
) -> AppSettings {
    store.update(settings)
}
