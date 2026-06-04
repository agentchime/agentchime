use std::{thread, time::Duration};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition};

const PANEL_LABEL: &str = "panel";
const WIDGET_LABEL: &str = "widget";
const MENU_LABEL: &str = "menu";
const MENU_WIDTH: i32 = 320;
const MENU_HEIGHT: i32 = 392;
const MENU_EDGE_GAP: i32 = 8;

#[tauri::command]
pub fn show_panel(app: AppHandle) -> Result<(), String> {
    show_window(&app, PANEL_LABEL, true)
}

#[tauri::command]
pub fn show_settings(app: AppHandle) -> Result<(), String> {
    show_window(&app, PANEL_LABEL, true)?;

    thread::spawn(move || {
        thread::sleep(Duration::from_millis(120));
        let _ = app.emit_to(PANEL_LABEL, "agentchime-open-settings", ());
    });

    Ok(())
}

#[tauri::command]
pub fn hide_panel(app: AppHandle) -> Result<(), String> {
    hide_window(&app, PANEL_LABEL)
}

#[tauri::command]
pub fn show_widget(app: AppHandle) -> Result<(), String> {
    show_window(&app, WIDGET_LABEL, false)
}

#[tauri::command]
pub fn hide_widget(app: AppHandle) -> Result<(), String> {
    hide_window(&app, WIDGET_LABEL)
}

#[tauri::command]
pub fn show_menu(app: AppHandle) -> Result<(), String> {
    show_window(&app, MENU_LABEL, true)
}

#[tauri::command]
pub fn hide_menu(app: AppHandle) -> Result<(), String> {
    hide_window(&app, MENU_LABEL)
}

#[tauri::command]
pub fn start_widget_drag(app: AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window(WIDGET_LABEL)
        .ok_or_else(|| format!("window '{WIDGET_LABEL}' was not found"))?;

    window.start_dragging().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

pub fn show_window(app: &AppHandle, label: &str, focus: bool) -> Result<(), String> {
    let window = app
        .get_webview_window(label)
        .ok_or_else(|| format!("window '{label}' was not found"))?;

    window.show().map_err(|error| error.to_string())?;
    let _ = window.unminimize();

    if focus {
        let _ = window.set_always_on_top(true);
        window.set_focus().map_err(|error| error.to_string())?;
        let _ = window.set_always_on_top(false);
    }

    Ok(())
}

pub fn hide_window(app: &AppHandle, label: &str) -> Result<(), String> {
    let window = app
        .get_webview_window(label)
        .ok_or_else(|| format!("window '{label}' was not found"))?;

    window.hide().map_err(|error| error.to_string())
}

pub fn show_menu_near(app: &AppHandle, x: f64, y: f64) -> Result<(), String> {
    let window = app
        .get_webview_window(MENU_LABEL)
        .ok_or_else(|| format!("window '{MENU_LABEL}' was not found"))?;

    let menu_size = window.outer_size().ok();
    let menu_width = menu_size
        .as_ref()
        .map(|size| size.width as i32)
        .unwrap_or(MENU_WIDTH);
    let menu_height = menu_size
        .as_ref()
        .map(|size| size.height as i32)
        .unwrap_or(MENU_HEIGHT);

    let mut target_x = x.round() as i32;
    let mut target_y = y.round() as i32;

    if let Some(monitor) = app
        .monitor_from_point(x, y)
        .map_err(|error| error.to_string())?
    {
        let work_area = monitor.work_area();
        let min_x = work_area.position.x + MENU_EDGE_GAP;
        let min_y = work_area.position.y + MENU_EDGE_GAP;
        let max_x = work_area.position.x + work_area.size.width as i32 - menu_width - MENU_EDGE_GAP;
        let max_y =
            work_area.position.y + work_area.size.height as i32 - menu_height - MENU_EDGE_GAP;

        target_x = target_x.clamp(min_x, max_x.max(min_x));
        target_y = target_y.clamp(min_y, max_y.max(min_y));
    } else {
        target_x = target_x.max(MENU_EDGE_GAP);
        target_y = target_y.max(MENU_EDGE_GAP);
    }

    window
        .set_position(PhysicalPosition::new(target_x, target_y))
        .map_err(|error| error.to_string())?;
    window.show().map_err(|error| error.to_string())?;
    window.set_focus().map_err(|error| error.to_string())
}
