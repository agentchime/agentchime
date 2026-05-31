import React from "react";
import ReactDOM from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, PhysicalPosition } from "@tauri-apps/api/window";
import "./styles.css";
import statecueMarkUrl from "../../../assets/brand/statecue-mark.svg";

const EVENT_SERVER_URL = "http://127.0.0.1:37632";
const WIDGET_POSITION_KEY = "statecue.widget.position";

type AgentState = "running" | "waiting" | "completed" | "failed" | "cancelled" | "idle";

type AgentSession = {
  id: string;
  title: string;
  source: "claude-code" | "codex-cli" | "gemini-cli" | "cursor-agent" | "custom";
  state: AgentState;
  detail?: string;
  projectPath?: string;
  updatedAt: string;
};

type Locale = "en" | "zh";

type AppSettings = {
  notifications: {
    waiting: boolean;
    completed: boolean;
    failed: boolean;
  };
};

type Messages = {
  appSubtitle: string;
  current: string;
  history: string;
  agents: string;
  waiting: string;
  noActiveSessions: string;
  noAgentSignals: string;
  noHistory: string;
  historyHint: string;
  sendLocalStatus: string;
  open: string;
  showWidget: string;
  hideWidget: string;
  hidePanel: string;
  clear: string;
  languageLabel: string;
  language: string;
  settings: string;
  close: string;
  quit: string;
  clearHistory: string;
  notificationSettings: string;
  windowControls: string;
  localReceiver: string;
  cleanupRules: string;
  notifyWaiting: string;
  notifyCompleted: string;
  notifyFailed: string;
  endpoint: string;
  completedCleanup: string;
  waitingCleanup: string;
  runningCleanup: string;
  failedCleanup: string;
  stateLabels: Record<AgentState, string>;
};

const messages: Record<Locale, Messages> = {
  en: {
    appSubtitle: "Status signals for AI agents.",
    current: "Current",
    history: "History",
    agents: "agents",
    waiting: "waiting",
    noActiveSessions: "No active sessions",
    noAgentSignals: "No agent signals yet",
    noHistory: "No history yet",
    historyHint: "Recent status changes will appear here.",
    sendLocalStatus: "StateCue is listening for local agent and terminal task signals.",
    open: "Open",
    showWidget: "Show Widget",
    hideWidget: "Hide Widget",
    hidePanel: "Hide Panel",
    clear: "Clear",
    languageLabel: "Language",
    language: "中文",
    settings: "Settings",
    close: "Close",
    quit: "Quit",
    clearHistory: "Clear History",
    notificationSettings: "Notifications",
    windowControls: "Windows",
    localReceiver: "Local receiver",
    cleanupRules: "Cleanup",
    notifyWaiting: "Waiting",
    notifyCompleted: "Completed",
    notifyFailed: "Failed",
    endpoint: "Endpoint",
    completedCleanup: "Completed and cancelled clear after 8s.",
    waitingCleanup: "Waiting clears after 10m without updates.",
    runningCleanup: "Running clears after 30m without updates.",
    failedCleanup: "Failed stays until manually cleared.",
    stateLabels: {
      running: "Running",
      waiting: "Waiting",
      completed: "Completed",
      failed: "Failed",
      cancelled: "Cancelled",
      idle: "Idle",
    },
  },
  zh: {
    appSubtitle: "AI agent 状态信号工具。",
    current: "当前",
    history: "历史",
    agents: "个 agent",
    waiting: "个等待",
    noActiveSessions: "暂无活跃任务",
    noAgentSignals: "还没有 agent 信号",
    noHistory: "还没有历史记录",
    historyHint: "最近的状态变化会显示在这里。",
    sendLocalStatus: "StateCue 正在等待本地 agent 或终端任务上报状态。",
    open: "打开",
    showWidget: "显示浮窗",
    hideWidget: "隐藏浮窗",
    hidePanel: "隐藏面板",
    clear: "清空",
    languageLabel: "语言",
    language: "English",
    settings: "设置",
    close: "关闭",
    quit: "退出",
    clearHistory: "清空历史",
    notificationSettings: "通知",
    windowControls: "窗口",
    localReceiver: "本地入口",
    cleanupRules: "清理规则",
    notifyWaiting: "等待时通知",
    notifyCompleted: "完成时通知",
    notifyFailed: "失败时通知",
    endpoint: "事件地址",
    completedCleanup: "已完成和已取消会在 8 秒后清理。",
    waitingCleanup: "等待状态 10 分钟无更新后清理。",
    runningCleanup: "运行状态 30 分钟无更新后清理。",
    failedCleanup: "失败状态会保留到手动清理。",
    stateLabels: {
      running: "运行中",
      waiting: "等待中",
      completed: "已完成",
      failed: "失败",
      cancelled: "已取消",
      idle: "空闲",
    },
  },
};

const idleSession: AgentSession = {
  id: "idle",
  title: "StateCue",
  source: "custom",
  state: "idle",
  detail: "Waiting for local agent signals",
  updatedAt: "",
};

function App() {
  const sessions = useSessions();
  const [locale, setLocale] = useLocale();
  const view = new URLSearchParams(window.location.search).get("view");
  const prioritySession = sessions[0] ?? idleSession;
  const t = messages[locale];

  React.useEffect(() => {
    document.body.dataset.view =
      view === "widget" ? "widget" : view === "menu" ? "menu" : "panel";
  }, [view]);

  if (view === "widget") {
    return <WidgetView locale={locale} session={prioritySession} sessions={sessions} t={t} />;
  }

  if (view === "menu") {
    return <TrayMenuView t={t} />;
  }

  return (
    <PanelView
      locale={locale}
      prioritySession={prioritySession}
      sessions={sessions}
      setLocale={setLocale}
      t={t}
    />
  );
}

function WidgetView({
  locale,
  session,
  sessions,
  t,
}: {
  locale: Locale;
  session: AgentSession;
  sessions: AgentSession[];
  t: Messages;
}) {
  useWidgetWindowPosition();
  const counts = getStateCounts(sessions);
  const runningCount = counts.running;
  const attentionCount = counts.waiting + counts.failed;
  const doneCount = counts.completed;

  return (
    <main className="widget-shell" lang={locale === "zh" ? "zh-CN" : "en"}>
      <section
        className="widget-pill"
        aria-label="Current agent status"
        onPointerDown={startWidgetDrag}
      >
        <div className="widget-grip" aria-hidden="true" data-widget-drag="true">
          <span />
          <span />
          <span />
        </div>

        <StateCueMark state={session.state} onClick={showPanelFromWidget} />

        <div className="widget-copy" onClick={showPanelFromWidget}>
          <strong>{session.title}</strong>
          <span>
            {t.stateLabels[session.state]} · {formatWidgetDetail(session, t)}
          </span>
        </div>

        <div className="widget-metrics" aria-label="Status counts" onClick={showPanelFromWidget}>
          <MetricDot state="running" value={runningCount} />
          <span className="widget-divider" aria-hidden="true" />
          <MetricDot state="waiting" value={attentionCount} />
          <span className="widget-divider" aria-hidden="true" />
          <MetricDot state="completed" value={doneCount} />
        </div>

        <div className="widget-actions" onPointerDown={(event) => event.stopPropagation()}>
          <button className="widget-close" type="button" onClick={hideWidgetFromWidget}>
            X
          </button>
        </div>
      </section>
    </main>
  );
}

function MetricDot({ state, value }: { state: AgentState; value: number }) {
  return (
    <span className="widget-metric">
      <span className={`state-dot ${state}`} aria-hidden="true" />
      <b>{value}</b>
    </span>
  );
}

function TrayMenuView({ t }: { t: Messages }) {
  React.useEffect(() => {
    document.body.dataset.view = "menu";
  }, []);

  const runAndHide = (action: () => Promise<unknown>) => {
    action()
      .catch((error) => console.error("StateCue menu action failed", error))
      .finally(() => invoke("hide_menu").catch(console.error));
  };

  return (
    <main className="tray-menu-shell">
      <nav className="tray-menu" aria-label="StateCue tray menu">
        <button type="button" onClick={() => runAndHide(() => invoke("show_panel"))}>
          <span className="menu-icon">▣</span>
          {t.showWidget === "显示浮窗" ? "显示面板" : "Show Panel"}
        </button>
        <button type="button" onClick={() => runAndHide(() => invoke("show_widget"))}>
          <span className="menu-icon">◉</span>
          {t.showWidget}
        </button>
        <button type="button" onClick={() => runAndHide(() => invoke("hide_widget"))}>
          <span className="menu-icon">◌</span>
          {t.hideWidget}
        </button>
        <button type="button" onClick={() => runAndHide(() => invoke("clear_sessions", { request: {} }))}>
          <span className="menu-icon">⌫</span>
          {t.clear}
        </button>
        <span className="tray-menu-separator" />
        <button type="button" onClick={() => runAndHide(() => invoke("show_panel"))}>
          <span className="menu-icon">⚙</span>
          {t.settings}
        </button>
        <button type="button" onClick={() => invoke("quit_app").catch(console.error)}>
          <span className="menu-icon">⏻</span>
          {t.quit}
        </button>
      </nav>
    </main>
  );
}

function PanelView({
  locale,
  prioritySession,
  sessions,
  setLocale,
  t,
}: {
  locale: Locale;
  prioritySession: AgentSession;
  sessions: AgentSession[];
  setLocale: React.Dispatch<React.SetStateAction<Locale>>;
  t: Messages;
}) {
  const counts = getStateCounts(sessions);
  const [panelMode, setPanelMode] = React.useState<"current" | "history">("current");
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [history, setHistory] = useHistory();
  const [settings, setSettings] = useAppSettings();
  const visibleSessions = sessions.length > 0 ? sessions : [idleSession];
  const clearCurrentView = () => {
    if (panelMode === "history") {
      clearHistory().then(setHistory).catch((error) => {
        console.error("Failed to clear StateCue history", error);
      });
      return;
    }

    invoke("clear_sessions", { request: {} }).catch((error) => {
      console.error("Failed to clear StateCue sessions", error);
    });
  };

  return (
    <main className="panel-shell" lang={locale === "zh" ? "zh-CN" : "en"}>
      <section className="panel" aria-label="StateCue status panel">
        <header className="panel-header">
          <div className="brand-line">
            <StateCueMark className="panel-mark" state={prioritySession.state} />
            <div>
              <h1>StateCue</h1>
              <p>{t.appSubtitle}</p>
            </div>
          </div>
          <div className="panel-window-actions">
            <button aria-label={t.settings} type="button" onClick={() => setSettingsOpen(true)}>
              ⚙
            </button>
            <button aria-label={t.close} type="button" onClick={() => invoke("hide_panel")}>
              ×
            </button>
          </div>
        </header>

        <section className="agents-head" aria-label="Agent status summary">
          <div className="panel-tabs" role="tablist" aria-label="StateCue views">
            <button
              aria-selected={panelMode === "current"}
              className={panelMode === "current" ? "active" : ""}
              role="tab"
              type="button"
              onClick={() => setPanelMode("current")}
            >
              AI Agents
            </button>
            <button
              aria-selected={panelMode === "history"}
              className={panelMode === "history" ? "active" : ""}
              role="tab"
              type="button"
              onClick={() => setPanelMode("history")}
            >
              {t.history}
            </button>
          </div>
          <div className="agents-counts">
            <StatusCount state="running" value={counts.running} />
            <StatusCount state="waiting" value={counts.waiting + counts.failed} />
            <StatusCount state="completed" value={counts.completed} />
            <StatusCount state="idle" value={counts.idle + counts.cancelled} />
          </div>
        </section>

        <div className="agent-list">
          {panelMode === "current" ? (
            visibleSessions.map((session) => (
              <AgentStatusRow key={session.id} session={session} t={t} />
            ))
          ) : history.length > 0 ? (
            history.map((session, index) => (
              <AgentStatusRow key={`${session.updatedAt}-${session.id}-${index}`} session={session} t={t} />
            ))
          ) : (
            <EmptyState title={t.noHistory} detail={t.historyHint} />
          )}
        </div>

        <footer className="panel-toolbar">
          <div className="panel-tool-icons">
            <button aria-label={t.localReceiver} type="button" onClick={() => setSettingsOpen(true)}>
              ▥
            </button>
            <button aria-label={t.notificationSettings} type="button" onClick={() => setSettingsOpen(true)}>
              ◌
            </button>
          </div>
          <div className="panel-toolbar-actions">
            <button type="button" onClick={clearCurrentView}>
              {panelMode === "history" ? t.clearHistory : t.clear}
            </button>
            <button
              className="language-button"
              type="button"
              onClick={() => setLocale((currentLocale) => (currentLocale === "en" ? "zh" : "en"))}
            >
              {locale === "en" ? "中文" : "English"} ˅
            </button>
          </div>
        </footer>

        {settingsOpen ? (
          <SettingsDialog
            locale={locale}
            settings={settings}
            setLocale={setLocale}
            setSettings={setSettings}
            t={t}
            onClose={() => setSettingsOpen(false)}
          />
        ) : null}
      </section>
    </main>
  );
}

function StatusCount({ state, value }: { state: AgentState; value: number }) {
  return (
    <span className="status-count">
      <i className={`state-dot ${state}`} aria-hidden="true" />
      <b>{value}</b>
    </span>
  );
}

function StateCueMark({
  className = "",
  state,
  onClick,
}: {
  className?: string;
  state: AgentState;
  onClick?: React.MouseEventHandler<HTMLElement>;
}) {
  return (
    <span
      className={`statecue-mark ${className}`.trim()}
      aria-hidden="true"
      data-state={state}
      onClick={onClick}
    >
      <img alt="" draggable={false} src={statecueMarkUrl} />
    </span>
  );
}

function SettingsDialog({
  locale,
  settings,
  setLocale,
  setSettings,
  t,
  onClose,
}: {
  locale: Locale;
  settings: AppSettings;
  setLocale: React.Dispatch<React.SetStateAction<Locale>>;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  t: Messages;
  onClose: () => void;
}) {
  const updateNotification = (key: keyof AppSettings["notifications"], value: boolean) => {
    setSettings((currentSettings) => ({
      ...currentSettings,
      notifications: {
        ...currentSettings.notifications,
        [key]: value,
      },
    }));
  };

  return (
    <div className="settings-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="settings-dialog"
        aria-label="StateCue settings"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="settings-header">
          <div className="settings-title">
            <StateCueMark className="settings-mark" state="idle" />
            <div>
              <h2>{t.settings}</h2>
              <p>{t.appSubtitle}</p>
            </div>
          </div>
          <button type="button" onClick={onClose}>
            {t.close}
          </button>
        </header>

        <div className="settings-section">
          <h3>{t.languageLabel}</h3>
          <button
            className="settings-row-button"
            type="button"
            onClick={() => setLocale((currentLocale) => (currentLocale === "en" ? "zh" : "en"))}
          >
            <span>{locale === "en" ? "English" : "中文"}</span>
            <b>{t.language}</b>
          </button>
        </div>

        <div className="settings-section">
          <h3>{t.notificationSettings}</h3>
          <ToggleRow
            checked={settings.notifications.waiting}
            label={t.notifyWaiting}
            onChange={(value) => updateNotification("waiting", value)}
          />
          <ToggleRow
            checked={settings.notifications.completed}
            label={t.notifyCompleted}
            onChange={(value) => updateNotification("completed", value)}
          />
          <ToggleRow
            checked={settings.notifications.failed}
            label={t.notifyFailed}
            onChange={(value) => updateNotification("failed", value)}
          />
        </div>

        <div className="settings-section">
          <h3>{t.windowControls}</h3>
          <div className="settings-action-list">
            <button type="button" onClick={() => invoke("show_widget")}>
              <span>◉</span>
              {t.showWidget}
            </button>
            <button type="button" onClick={() => invoke("hide_widget")}>
              <span>◌</span>
              {t.hideWidget}
            </button>
            <button type="button" onClick={() => invoke("hide_panel")}>
              <span>▣</span>
              {t.hidePanel}
            </button>
            <button type="button" onClick={() => invoke("quit_app")}>
              <span>⏻</span>
              {t.quit}
            </button>
          </div>
        </div>

        <div className="settings-section">
          <h3>{t.localReceiver}</h3>
          <dl className="settings-meta">
            <div>
              <dt>{t.endpoint}</dt>
              <dd>{EVENT_SERVER_URL}</dd>
            </div>
          </dl>
        </div>

        <div className="settings-section">
          <h3>{t.cleanupRules}</h3>
          <ul className="settings-list">
            <li>{t.completedCleanup}</li>
            <li>{t.waitingCleanup}</li>
            <li>{t.runningCleanup}</li>
            <li>{t.failedCleanup}</li>
          </ul>
        </div>
      </section>
    </div>
  );
}

function AgentStatusRow({ session, t }: { session: AgentSession; t: Messages }) {
  const timestamp = formatUpdatedAt(session.updatedAt);

  return (
    <article className="agent-card" data-state={session.state}>
      <span className={`state-dot ${session.state}`} aria-hidden="true" />
      <div className="agent-card-main">
        <h2>{session.title}</h2>
        <p>
          <span className="agent-state-label">{t.stateLabels[session.state]}</span>
          {session.detail ? <span className="agent-detail"> · {session.detail}</span> : null}
        </p>
        <small>{sourceLabel(session.source)}</small>
      </div>
      <div className="agent-card-meta">
        <strong>{timestamp}</strong>
        {session.state === "completed" ? <span className="agent-done" aria-label="completed">✓</span> : null}
      </div>
    </article>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <article className="empty-state">
      <span className="state-dot idle" aria-hidden="true" />
      <div>
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
    </article>
  );
}

function ToggleRow({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="toggle-row">
      <span>{label}</span>
      <input checked={checked} onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      <span className="toggle-track" aria-hidden="true" />
    </label>
  );
}

function useLocale() {
  const [locale, setLocale] = React.useState<Locale>(() => {
    const savedLocale = window.localStorage.getItem("statecue.locale");
    return savedLocale === "zh" ? "zh" : "en";
  });

  React.useEffect(() => {
    window.localStorage.setItem("statecue.locale", locale);
  }, [locale]);

  return [locale, setLocale] as const;
}

function useAppSettings() {
  const [settings, setSettings] = React.useState<AppSettings>(() => {
    const savedSettings = window.localStorage.getItem("statecue.settings");

    if (savedSettings) {
      try {
        return normalizeSettings(JSON.parse(savedSettings));
      } catch {
        return defaultSettings();
      }
    }

    return defaultSettings();
  });

  React.useEffect(() => {
    let isMounted = true;

    invoke<AppSettings>("get_app_settings")
      .then((backendSettings) => {
        if (isMounted && !window.localStorage.getItem("statecue.settings")) {
          setSettings(normalizeSettings(backendSettings));
        }
      })
      .catch((error) => {
        console.error("Failed to load StateCue settings", error);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  React.useEffect(() => {
    window.localStorage.setItem("statecue.settings", JSON.stringify(settings));
    invoke("update_app_settings", { settings }).catch((error) => {
      console.error("Failed to update StateCue settings", error);
    });
  }, [settings]);

  return [settings, setSettings] as const;
}

function useSessions() {
  const [sessions, setSessions] = React.useState<AgentSession[]>([]);

  React.useEffect(() => {
    let isMounted = true;

    const loadSessions = () => {
      getSessions()
        .then((nextSessions) => {
          if (isMounted) {
            setSessions(nextSessions);
          }
        })
        .catch((error) => {
          console.error("Failed to load StateCue sessions", error);
        });
    };

    loadSessions();
    const refreshInterval = window.setInterval(loadSessions, 1000);

    const unlisten = listen<AgentSession[]>("statecue-sessions-updated", (event) => {
      if (isMounted) {
        setSessions(event.payload);
      }
    });

    return () => {
      isMounted = false;
      window.clearInterval(refreshInterval);
      unlisten.then((dispose) => dispose()).catch(console.error);
    };
  }, []);

  return sessions;
}

function useHistory() {
  const [history, setHistory] = React.useState<AgentSession[]>([]);

  React.useEffect(() => {
    let isMounted = true;

    const loadHistory = () => {
      getHistory()
        .then((nextHistory) => {
          if (isMounted) {
            setHistory(nextHistory);
          }
        })
        .catch((error) => {
          console.error("Failed to load StateCue history", error);
        });
    };

    loadHistory();
    const refreshInterval = window.setInterval(loadHistory, 2000);

    const unlisten = listen<AgentSession[]>("statecue-history-updated", (event) => {
      if (isMounted) {
        setHistory(event.payload);
      }
    });

    return () => {
      isMounted = false;
      window.clearInterval(refreshInterval);
      unlisten.then((dispose) => dispose()).catch(console.error);
    };
  }, []);

  return [history, setHistory] as const;
}

function getStateCounts(sessions: AgentSession[]) {
  return sessions.reduce(
    (counts, session) => {
      counts[session.state] += 1;
      return counts;
    },
    {
      running: 0,
      waiting: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
      idle: sessions.length === 0 ? 1 : 0,
    } satisfies Record<AgentState, number>,
  );
}

function useWidgetWindowPosition() {
  React.useEffect(() => {
    const currentWindow = getCurrentWindow();
    const savedPosition = window.localStorage.getItem(WIDGET_POSITION_KEY);

    if (savedPosition) {
      try {
        const position = JSON.parse(savedPosition) as { x?: unknown; y?: unknown };

        if (typeof position.x === "number" && typeof position.y === "number") {
          currentWindow
            .setPosition(new PhysicalPosition(position.x, position.y))
            .catch((error) => console.error("Failed to restore StateCue widget position", error));
        }
      } catch {
        window.localStorage.removeItem(WIDGET_POSITION_KEY);
      }
    }

    const unlisten = currentWindow.onMoved(({ payload }) => {
      window.localStorage.setItem(
        WIDGET_POSITION_KEY,
        JSON.stringify({ x: payload.x, y: payload.y }),
      );
    });

    return () => {
      unlisten.then((dispose) => dispose()).catch(console.error);
    };
  }, []);
}

function startWidgetDrag(event: React.PointerEvent<HTMLElement>) {
  if (
    event.button !== 0 ||
    (event.target as HTMLElement).closest("button") ||
    !(event.target as HTMLElement).closest("[data-widget-drag='true']")
  ) {
    return;
  }

  invoke("start_widget_drag").catch((error) => console.error("Failed to drag StateCue widget", error));
}

function showPanelFromWidget(event: React.MouseEvent<HTMLElement>) {
  event.stopPropagation();
  invoke("show_panel").catch((error) => console.error("Failed to show StateCue panel", error));
}

function hideWidgetFromWidget(event: React.MouseEvent<HTMLButtonElement>) {
  event.stopPropagation();
  invoke("hide_widget").catch((error) => console.error("Failed to hide StateCue widget", error));
}

function defaultSettings(): AppSettings {
  return {
    notifications: {
      waiting: true,
      completed: true,
      failed: true,
    },
  };
}

function normalizeSettings(value: unknown): AppSettings {
  const fallback = defaultSettings();

  if (!value || typeof value !== "object") {
    return fallback;
  }

  const candidate = value as Partial<AppSettings>;
  const notifications = (
    candidate.notifications && typeof candidate.notifications === "object"
      ? candidate.notifications
      : {}
  ) as Partial<AppSettings["notifications"]>;

  return {
    notifications: {
      waiting:
        typeof notifications.waiting === "boolean"
          ? notifications.waiting
          : fallback.notifications.waiting,
      completed:
        typeof notifications.completed === "boolean"
          ? notifications.completed
          : fallback.notifications.completed,
      failed:
        typeof notifications.failed === "boolean"
          ? notifications.failed
          : fallback.notifications.failed,
    },
  };
}

async function getSessions() {
  try {
    const response = await fetch(`${EVENT_SERVER_URL}/sessions`);

    if (response.ok) {
      return (await response.json()) as AgentSession[];
    }
  } catch {
    // Fall back to Tauri invoke below when the local HTTP endpoint is not ready yet.
  }

  return invoke<AgentSession[]>("get_sessions");
}

async function getHistory() {
  try {
    const response = await fetch(`${EVENT_SERVER_URL}/history`);

    if (response.ok) {
      return (await response.json()) as AgentSession[];
    }
  } catch {
    // Fall back to Tauri invoke below when the local HTTP endpoint is not ready yet.
  }

  return invoke<AgentSession[]>("get_history");
}

async function clearHistory() {
  try {
    const response = await fetch(`${EVENT_SERVER_URL}/history/clear`, {
      method: "POST",
    });

    if (response.ok) {
      return (await response.json()) as AgentSession[];
    }
  } catch {
    // Fall back to Tauri invoke below when the local HTTP endpoint is not ready yet.
  }

  return invoke<AgentSession[]>("clear_history");
}

function formatUpdatedAt(updatedAt: string) {
  const timestamp = Number(updatedAt);

  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return "now";
  }

  const secondsAgo = Math.max(0, Math.floor(Date.now() / 1000 - timestamp));

  if (secondsAgo < 60) {
    return "now";
  }

  const minutesAgo = Math.floor(secondsAgo / 60);

  if (minutesAgo < 60) {
    return `${minutesAgo}m`;
  }

  return `${Math.floor(minutesAgo / 60)}h`;
}

function formatWidgetDetail(session: AgentSession, t: Messages) {
  if (session.id === "idle") {
    return t.noActiveSessions;
  }

  const updatedAt = formatUpdatedAt(session.updatedAt);
  const detail = session.detail?.trim();

  if (!detail) {
    return updatedAt;
  }

  return updatedAt === "now" ? detail : `${detail} · ${updatedAt}`;
}

function sourceLabel(source: AgentSession["source"]) {
  switch (source) {
    case "claude-code":
      return "Claude Code";
    case "codex-cli":
      return "Codex CLI";
    case "gemini-cli":
      return "Gemini CLI";
    case "cursor-agent":
      return "Cursor Agent";
    case "custom":
      return "Custom";
  }
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
