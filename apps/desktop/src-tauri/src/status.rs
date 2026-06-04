use crate::{notifications, settings::SettingsStore, tray_status};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter};

const STATUS_UPDATED_EVENT: &str = "agentchime-sessions-updated";
const HISTORY_UPDATED_EVENT: &str = "agentchime-history-updated";
const EVENT_PORT: u16 = 37632;
const AUTO_CLEAR_SECONDS: u64 = 8;
const WAITING_STALE_SECONDS: u64 = 10 * 60;
const RUNNING_STALE_SECONDS: u64 = 30 * 60;
const HISTORY_LIMIT: usize = 50;

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum AgentSource {
    ClaudeCode,
    CodexCli,
    GeminiCli,
    CursorAgent,
    Custom,
}

#[derive(Clone, Debug, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AgentState {
    Running,
    Waiting,
    Completed,
    Failed,
    Cancelled,
    Idle,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentStatusEvent {
    pub id: String,
    pub source: AgentSource,
    pub state: AgentState,
    pub title: String,
    #[serde(default)]
    pub detail: Option<String>,
    #[serde(default)]
    pub project_path: Option<String>,
    #[serde(default = "current_timestamp")]
    pub updated_at: String,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearSessionsRequest {
    #[serde(default)]
    pub id: Option<String>,
}

#[derive(Clone, Default)]
pub struct StatusStore {
    sessions: Arc<Mutex<HashMap<String, AgentStatusEvent>>>,
    history: Arc<Mutex<Vec<AgentStatusEvent>>>,
}

impl StatusStore {
    pub fn sessions(&self) -> Vec<AgentStatusEvent> {
        let mut sessions: Vec<_> = self
            .sessions
            .lock()
            .expect("status store lock was poisoned")
            .values()
            .cloned()
            .collect();

        sessions.sort_by(|left, right| {
            state_priority(&left.state)
                .cmp(&state_priority(&right.state))
                .then_with(|| right.updated_at.cmp(&left.updated_at))
        });

        sessions
    }

    pub fn upsert(&self, mut event: AgentStatusEvent) -> Vec<AgentStatusEvent> {
        if event.updated_at.trim().is_empty() {
            event.updated_at = current_timestamp();
        }

        self.record_history(event.clone());

        self.sessions
            .lock()
            .expect("status store lock was poisoned")
            .insert(event.id.clone(), event);

        self.sessions()
    }

    pub fn history(&self) -> Vec<AgentStatusEvent> {
        self.history
            .lock()
            .expect("status history lock was poisoned")
            .clone()
    }

    pub fn clear_history(&self) -> Vec<AgentStatusEvent> {
        self.history
            .lock()
            .expect("status history lock was poisoned")
            .clear();

        self.history()
    }

    pub fn clear(&self, id: Option<&str>) -> Vec<AgentStatusEvent> {
        let mut sessions = self
            .sessions
            .lock()
            .expect("status store lock was poisoned");

        if let Some(id) = id {
            sessions.remove(id);
        } else {
            sessions.clear();
        }

        drop(sessions);
        self.sessions()
    }

    pub fn get(&self, id: &str) -> Option<AgentStatusEvent> {
        self.sessions
            .lock()
            .expect("status store lock was poisoned")
            .get(id)
            .cloned()
    }

    fn record_history(&self, event: AgentStatusEvent) {
        let mut history = self
            .history
            .lock()
            .expect("status history lock was poisoned");

        history.insert(0, event);
        history.truncate(HISTORY_LIMIT);
    }
}

#[tauri::command]
pub fn get_sessions(store: tauri::State<'_, StatusStore>) -> Vec<AgentStatusEvent> {
    store.sessions()
}

#[tauri::command]
pub fn get_history(store: tauri::State<'_, StatusStore>) -> Vec<AgentStatusEvent> {
    store.history()
}

#[tauri::command]
pub fn emit_status_event(
    event: AgentStatusEvent,
    store: tauri::State<'_, StatusStore>,
    settings: tauri::State<'_, SettingsStore>,
    app: AppHandle,
) -> Result<Vec<AgentStatusEvent>, String> {
    let previous = store.get(&event.id);
    notifications::maybe_notify(&app, previous.as_ref(), &event, settings.inner());
    let auto_clear_event = event.clone();
    let sessions = store.upsert(event);
    schedule_auto_clear(store.inner().clone(), app.clone(), auto_clear_event);
    tray_status::update_tray(&app, &sessions);
    emit_status_updates(&app, store.inner(), &sessions)?;
    Ok(sessions)
}

#[tauri::command]
pub fn clear_sessions(
    request: ClearSessionsRequest,
    store: tauri::State<'_, StatusStore>,
    app: AppHandle,
) -> Result<Vec<AgentStatusEvent>, String> {
    let sessions = store.clear(request.id.as_deref());
    tray_status::update_tray(&app, &sessions);
    app.emit(STATUS_UPDATED_EVENT, &sessions)
        .map_err(|error| error.to_string())?;
    Ok(sessions)
}

#[tauri::command]
pub fn clear_history(
    store: tauri::State<'_, StatusStore>,
    app: AppHandle,
) -> Result<Vec<AgentStatusEvent>, String> {
    let history = store.clear_history();
    app.emit(HISTORY_UPDATED_EVENT, &history)
        .map_err(|error| error.to_string())?;
    Ok(history)
}

pub fn start_event_server(store: StatusStore, settings: SettingsStore, app: AppHandle) {
    thread::spawn(move || {
        let address = format!("127.0.0.1:{EVENT_PORT}");
        let listener = match TcpListener::bind(&address) {
            Ok(listener) => listener,
            Err(error) => {
                eprintln!("AgentChime could not start event server at {address}: {error}");
                return;
            }
        };

        for stream in listener.incoming() {
            match stream {
                Ok(stream) => handle_stream(stream, &store, &settings, &app),
                Err(error) => eprintln!("AgentChime event server connection failed: {error}"),
            }
        }
    });
}

fn handle_stream(
    mut stream: TcpStream,
    store: &StatusStore,
    settings: &SettingsStore,
    app: &AppHandle,
) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));

    let request = match read_http_request(&mut stream) {
        Ok(request) => request,
        Err(error) => {
            write_response(
                &mut stream,
                400,
                &format!(r#"{{"error":"failed to read request: {error}"}}"#),
            );
            return;
        }
    };
    let first_line = request.lines().next().unwrap_or_default();

    if first_line.starts_with("OPTIONS ") {
        write_response(&mut stream, 204, "");
        return;
    }

    if first_line.starts_with("GET /sessions ") {
        match serde_json::to_string(&store.sessions()) {
            Ok(body) => write_response(&mut stream, 200, &body),
            Err(error) => write_response(
                &mut stream,
                500,
                &format!(r#"{{"error":"failed to serialize sessions: {error}"}}"#),
            ),
        }
        return;
    }

    if first_line.starts_with("GET /history ") {
        match serde_json::to_string(&store.history()) {
            Ok(body) => write_response(&mut stream, 200, &body),
            Err(error) => write_response(
                &mut stream,
                500,
                &format!(r#"{{"error":"failed to serialize history: {error}"}}"#),
            ),
        }
        return;
    }

    if !first_line.starts_with("POST /events ") {
        if first_line.starts_with("POST /sessions/clear ") {
            handle_clear_request(&request, &mut stream, store, app);
        } else if first_line.starts_with("POST /history/clear ") {
            handle_clear_history_request(&mut stream, store, app);
        } else {
            write_response(&mut stream, 404, r#"{"error":"not found"}"#);
        }
        return;
    }

    let Some((_, body)) = request.split_once("\r\n\r\n") else {
        write_response(&mut stream, 400, r#"{"error":"missing request body"}"#);
        return;
    };

    let event = match serde_json::from_str::<AgentStatusEvent>(body.trim()) {
        Ok(event) => event,
        Err(error) => {
            write_response(
                &mut stream,
                400,
                &format!(r#"{{"error":"invalid status event: {error}"}}"#),
            );
            return;
        }
    };

    let previous = store.get(&event.id);
    notifications::maybe_notify(app, previous.as_ref(), &event, settings);
    let auto_clear_event = event.clone();
    let sessions = store.upsert(event);
    schedule_auto_clear(store.clone(), app.clone(), auto_clear_event);
    tray_status::update_tray(app, &sessions);
    if let Err(error) = emit_status_updates(app, store, &sessions) {
        write_response(
            &mut stream,
            500,
            &format!(r#"{{"error":"failed to notify UI: {error}"}}"#),
        );
        return;
    }

    match serde_json::to_string(&sessions) {
        Ok(body) => write_response(&mut stream, 200, &body),
        Err(error) => write_response(
            &mut stream,
            500,
            &format!(r#"{{"error":"failed to serialize sessions: {error}"}}"#),
        ),
    }
}

fn emit_status_updates(
    app: &AppHandle,
    store: &StatusStore,
    sessions: &[AgentStatusEvent],
) -> Result<(), String> {
    app.emit(STATUS_UPDATED_EVENT, sessions)
        .map_err(|error| error.to_string())?;
    app.emit(HISTORY_UPDATED_EVENT, store.history())
        .map_err(|error| error.to_string())?;
    Ok(())
}

fn schedule_auto_clear(store: StatusStore, app: AppHandle, event: AgentStatusEvent) {
    let Some(delay) = auto_clear_delay(&event.state) else {
        return;
    };

    thread::spawn(move || {
        thread::sleep(Duration::from_secs(delay));

        let Some(current) = store.get(&event.id) else {
            return;
        };

        if current.updated_at != event.updated_at || auto_clear_delay(&current.state).is_none() {
            return;
        }

        let sessions = store.clear(Some(&event.id));
        tray_status::update_tray(&app, &sessions);
        if let Err(error) = app.emit(STATUS_UPDATED_EVENT, &sessions) {
            eprintln!("AgentChime could not emit auto-clear update: {error}");
        }
    });
}

fn auto_clear_delay(state: &AgentState) -> Option<u64> {
    match state {
        AgentState::Completed | AgentState::Cancelled => Some(AUTO_CLEAR_SECONDS),
        AgentState::Waiting => Some(WAITING_STALE_SECONDS),
        AgentState::Running => Some(RUNNING_STALE_SECONDS),
        AgentState::Failed | AgentState::Idle => None,
    }
}

fn handle_clear_request(
    request: &str,
    stream: &mut TcpStream,
    store: &StatusStore,
    app: &AppHandle,
) {
    let body = request
        .split_once("\r\n\r\n")
        .map(|(_, body)| body.trim())
        .unwrap_or_default();

    let clear_request = if body.is_empty() {
        ClearSessionsRequest::default()
    } else {
        match serde_json::from_str::<ClearSessionsRequest>(body) {
            Ok(request) => request,
            Err(error) => {
                write_response(
                    stream,
                    400,
                    &format!(r#"{{"error":"invalid clear request: {error}"}}"#),
                );
                return;
            }
        }
    };

    let sessions = store.clear(clear_request.id.as_deref());
    tray_status::update_tray(app, &sessions);
    if let Err(error) = app.emit(STATUS_UPDATED_EVENT, &sessions) {
        write_response(
            stream,
            500,
            &format!(r#"{{"error":"failed to notify UI: {error}"}}"#),
        );
        return;
    }

    match serde_json::to_string(&sessions) {
        Ok(body) => write_response(stream, 200, &body),
        Err(error) => write_response(
            stream,
            500,
            &format!(r#"{{"error":"failed to serialize sessions: {error}"}}"#),
        ),
    }
}

fn handle_clear_history_request(stream: &mut TcpStream, store: &StatusStore, app: &AppHandle) {
    let history = store.clear_history();

    if let Err(error) = app.emit(HISTORY_UPDATED_EVENT, &history) {
        write_response(
            stream,
            500,
            &format!(r#"{{"error":"failed to notify UI: {error}"}}"#),
        );
        return;
    }

    match serde_json::to_string(&history) {
        Ok(body) => write_response(stream, 200, &body),
        Err(error) => write_response(
            stream,
            500,
            &format!(r#"{{"error":"failed to serialize history: {error}"}}"#),
        ),
    }
}

fn write_response(stream: &mut TcpStream, status: u16, body: &str) {
    let status_text = match status {
        200 => "OK",
        204 => "No Content",
        400 => "Bad Request",
        404 => "Not Found",
        500 => "Internal Server Error",
        _ => "OK",
    };

    let response = format!(
        "HTTP/1.1 {status} {status_text}\r\n\
         Content-Type: application/json\r\n\
         Access-Control-Allow-Origin: *\r\n\
         Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n\
         Access-Control-Allow-Headers: Content-Type\r\n\
         Content-Length: {}\r\n\
         Connection: close\r\n\r\n{}",
        body.as_bytes().len(),
        body
    );

    let _ = stream.write_all(response.as_bytes());
}

fn read_http_request(stream: &mut TcpStream) -> std::io::Result<String> {
    let mut data = Vec::new();
    let mut buffer = [0; 4096];
    let mut header_end = None;

    while header_end.is_none() {
        let bytes_read = stream.read(&mut buffer)?;
        if bytes_read == 0 {
            break;
        }

        data.extend_from_slice(&buffer[..bytes_read]);
        header_end = find_header_end(&data);
    }

    let Some(header_end) = header_end else {
        return Ok(String::from_utf8_lossy(&data).into_owned());
    };

    let headers = String::from_utf8_lossy(&data[..header_end]);
    let content_length = headers
        .lines()
        .find_map(|line| {
            let (name, value) = line.split_once(':')?;
            name.eq_ignore_ascii_case("content-length")
                .then(|| value.trim().parse::<usize>().ok())
                .flatten()
        })
        .unwrap_or(0);

    let expected_len = header_end + 4 + content_length;
    while data.len() < expected_len {
        let bytes_read = stream.read(&mut buffer)?;
        if bytes_read == 0 {
            break;
        }

        data.extend_from_slice(&buffer[..bytes_read]);
    }

    Ok(String::from_utf8_lossy(&data).into_owned())
}

fn find_header_end(data: &[u8]) -> Option<usize> {
    data.windows(4).position(|window| window == b"\r\n\r\n")
}

fn state_priority(state: &AgentState) -> u8 {
    match state {
        AgentState::Waiting => 0,
        AgentState::Failed => 1,
        AgentState::Running => 2,
        AgentState::Completed => 3,
        AgentState::Cancelled => 4,
        AgentState::Idle => 5,
    }
}

fn current_timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
        .to_string()
}
