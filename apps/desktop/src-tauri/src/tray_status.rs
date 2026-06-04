use crate::status::{AgentState, AgentStatusEvent};
use tauri::{image::Image, AppHandle};

pub const TRAY_ID: &str = "agentchime-main";
const TRAY_ICON_SIZE: u32 = 32;

pub fn update_tray(app: &AppHandle, sessions: &[AgentStatusEvent]) {
    #[cfg(desktop)]
    {
        let Some(tray) = app.tray_by_id(TRAY_ID) else {
            return;
        };

        if let Err(error) = tray.set_tooltip(Some(tooltip_for_sessions(sessions))) {
            eprintln!("AgentChime could not update tray tooltip: {error}");
        }

        if let Err(error) = tray.set_icon(Some(icon_for_sessions(sessions))) {
            eprintln!("AgentChime could not update tray icon: {error}");
        }
    }

    #[cfg(not(desktop))]
    let _ = (app, sessions);
}

pub fn icon_for_sessions(sessions: &[AgentStatusEvent]) -> Image<'static> {
    let state = sessions
        .first()
        .map(|session| &session.state)
        .unwrap_or(&AgentState::Idle);

    status_ring_icon(color_for_state(state))
}

fn tooltip_for_sessions(sessions: &[AgentStatusEvent]) -> String {
    let Some(priority_session) = sessions.first() else {
        return "AgentChime: idle".to_string();
    };

    let waiting_count = sessions
        .iter()
        .filter(|session| session.state == AgentState::Waiting)
        .count();

    format!(
        "AgentChime: {} - {} ({} agent{}, {} waiting)",
        state_label(&priority_session.state),
        priority_session.title,
        sessions.len(),
        if sessions.len() == 1 { "" } else { "s" },
        waiting_count
    )
}

fn state_label(state: &AgentState) -> &'static str {
    match state {
        AgentState::Running => "running",
        AgentState::Waiting => "waiting",
        AgentState::Completed => "completed",
        AgentState::Failed => "failed",
        AgentState::Cancelled => "cancelled",
        AgentState::Idle => "idle",
    }
}

fn color_for_state(state: &AgentState) -> [u8; 4] {
    match state {
        AgentState::Running => [255, 201, 74, 255],
        AgentState::Waiting | AgentState::Failed => [255, 90, 85, 255],
        AgentState::Completed => [92, 220, 105, 255],
        AgentState::Cancelled => [126, 142, 160, 255],
        AgentState::Idle => [126, 142, 160, 255],
    }
}

fn status_ring_icon(status_color: [u8; 4]) -> Image<'static> {
    let size = TRAY_ICON_SIZE as usize;
    let mut rgba = vec![0_u8; size * size * 4];

    for y in 0..size {
        for x in 0..size {
            let dx = x as f32 + 0.5 - 16.0;
            let dy = y as f32 + 0.5 - 16.0;
            let distance = (dx * dx + dy * dy).sqrt();
            let index = (y * size + x) * 4;

            let pixel = if (11.2..=14.8).contains(&distance) {
                status_color
            } else if (6.2..=10.2).contains(&distance) {
                [88, 130, 255, 255]
            } else if distance <= 5.6 {
                [5, 11, 18, 255]
            } else if (18.0..=20.2).contains(&distance) && dx > 5.0 && dy > 5.0 {
                [126, 142, 160, 255]
            } else {
                [0, 0, 0, 0]
            };

            rgba[index..index + 4].copy_from_slice(&pixel);
        }
    }

    Image::new_owned(rgba, TRAY_ICON_SIZE, TRAY_ICON_SIZE)
}
