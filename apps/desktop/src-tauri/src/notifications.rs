use crate::{
    settings::{NotificationSettings, SettingsStore},
    status::{AgentState, AgentStatusEvent},
};
use tauri::AppHandle;
use tauri_plugin_notification::NotificationExt;

pub fn maybe_notify(
    app: &AppHandle,
    previous: Option<&AgentStatusEvent>,
    event: &AgentStatusEvent,
    settings: &SettingsStore,
) {
    let Some((title_prefix, fallback_body)) = notification_copy(&event.state) else {
        return;
    };

    if !notification_enabled(&event.state, &settings.get().notifications) {
        return;
    }

    if previous.is_some_and(|previous| previous.state == event.state) {
        return;
    }

    let title = format!("{title_prefix}: {}", event.title);
    let body = event.detail.as_deref().unwrap_or(fallback_body);

    if let Err(error) = app.notification().builder().title(title).body(body).show() {
        eprintln!("AgentChime could not show notification: {error}");
    }
}

fn notification_copy(state: &AgentState) -> Option<(&'static str, &'static str)> {
    match state {
        AgentState::Waiting => Some(("AgentChime waiting", "Agent needs your input")),
        AgentState::Completed => Some(("AgentChime completed", "Task completed")),
        AgentState::Failed => Some(("AgentChime failed", "Task failed")),
        AgentState::Running | AgentState::Cancelled | AgentState::Idle => None,
    }
}

fn notification_enabled(state: &AgentState, settings: &NotificationSettings) -> bool {
    match state {
        AgentState::Waiting => settings.waiting,
        AgentState::Completed => settings.completed,
        AgentState::Failed => settings.failed,
        AgentState::Running | AgentState::Cancelled | AgentState::Idle => false,
    }
}
