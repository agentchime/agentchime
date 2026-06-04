mod integrations;
mod notifications;
mod settings;
mod status;
mod tray_status;
mod windows;

use tauri::Emitter;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let status_store = status::StatusStore::default();
    let settings_store = settings::SettingsStore::default();
    let menu_status_store = status_store.clone();

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .manage(status_store.clone())
        .manage(settings_store.clone())
        .invoke_handler(tauri::generate_handler![
            status::get_sessions,
            status::get_history,
            status::emit_status_event,
            status::clear_sessions,
            status::clear_history,
            integrations::get_integration_statuses,
            integrations::install_claude_code_integration,
            integrations::install_codex_cli_integration,
            settings::get_app_settings,
            settings::update_app_settings,
            windows::show_panel,
            windows::show_settings,
            windows::hide_panel,
            windows::show_widget,
            windows::hide_widget,
            windows::show_menu,
            windows::hide_menu,
            windows::start_widget_drag,
            windows::quit_app
        ])
        .setup(move |app| {
            status::start_event_server(
                status_store.clone(),
                settings_store.clone(),
                app.handle().clone(),
            );

            std::thread::spawn(integrations::auto_configure_available_integrations);

            #[cfg(desktop)]
            {
                use tauri::menu::{Menu, MenuItem};
                use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

                let show_panel =
                    MenuItem::with_id(app, "show_panel", "Show Panel", true, None::<&str>)?;
                let hide_panel =
                    MenuItem::with_id(app, "hide_panel", "Hide Panel", true, None::<&str>)?;
                let show_widget =
                    MenuItem::with_id(app, "show_widget", "Show Widget", true, None::<&str>)?;
                let hide_widget =
                    MenuItem::with_id(app, "hide_widget", "Hide Widget", true, None::<&str>)?;
                let clear = MenuItem::with_id(app, "clear", "Clear", true, None::<&str>)?;
                let settings = MenuItem::with_id(app, "settings", "Settings", true, None::<&str>)?;
                let quit = MenuItem::with_id(app, "quit", "Quit AgentChime", true, None::<&str>)?;
                let _menu = Menu::with_items(
                    app,
                    &[
                        &show_panel,
                        &hide_panel,
                        &show_widget,
                        &hide_widget,
                        &clear,
                        &settings,
                        &quit,
                    ],
                )?;

                let _tray = TrayIconBuilder::with_id(tray_status::TRAY_ID)
                    .icon(tray_status::icon_for_sessions(&[]))
                    .tooltip("AgentChime")
                    .show_menu_on_left_click(false)
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button,
                            button_state,
                            position,
                            ..
                        } = event
                        {
                            if button_state == MouseButtonState::Up {
                                let app = tray.app_handle();
                                match button {
                                    MouseButton::Left => {
                                        let _ = windows::show_window(app, "panel", true);
                                    }
                                    MouseButton::Right => {
                                        let _ =
                                            windows::show_menu_near(app, position.x, position.y);
                                    }
                                    _ => {}
                                }
                            }
                        }
                    })
                    .build(app)?;
            }

            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { api, .. } => match window.label() {
                "panel" | "widget" | "menu" => {
                    api.prevent_close();
                    let _ = window.hide();
                }
                _ => {}
            },
            tauri::WindowEvent::Focused(false) if window.label() == "menu" => {
                let _ = window.hide();
            }
            _ => {}
        })
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "show_panel" => {
                let _ = windows::show_window(app, "panel", true);
            }
            "hide_panel" => {
                let _ = windows::hide_window(app, "panel");
            }
            "show_widget" => {
                let _ = windows::show_window(app, "widget", false);
            }
            "hide_widget" => {
                let _ = windows::hide_window(app, "widget");
            }
            "show_menu" => {
                let _ = windows::show_window(app, "menu", true);
            }
            "clear" => {
                let sessions = menu_status_store.clear(None);
                tray_status::update_tray(app, &sessions);
                let _ = app.emit("agentchime-sessions-updated", &sessions);
            }
            "settings" => {
                let _ = windows::show_settings(app.clone());
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("error while running AgentChime desktop app");
}
