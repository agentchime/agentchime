import React from "react";
import ReactDOM from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, PhysicalPosition } from "@tauri-apps/api/window";
import "./styles.css";
import agentchimeMarkUrl from "../../../assets/brand/agentchime-mark.svg";

const EVENT_SERVER_URL = "http://127.0.0.1:37632";
const WIDGET_POSITION_KEY = "agentchime.widget.position";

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
type ThemePreference = "system" | "light" | "dark";
type SettingsTab = "general" | "appearance" | "integrations" | "notifications" | "advanced";

type AppSettings = {
  notifications: {
    waiting: boolean;
    completed: boolean;
    failed: boolean;
  };
  appearance: {
    theme: ThemePreference;
  };
};

type IntegrationState = "configured" | "legacy" | "not-configured" | "invalid" | "basic" | "unknown";

type IntegrationStatus = {
  id: AgentSession["source"];
  name: string;
  state: IntegrationState;
  detail: string;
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
  general: string;
  appearance: string;
  advanced: string;
  colorMode: string;
  colorModeDetail: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  windowBehavior: string;
  hideToTray: string;
  interfaceScale: string;
  comfortable: string;
  integrations: string;
  connectAgents: string;
  enable: string;
  sendTestSignal: string;
  oneClickConfigure: string;
  configured: string;
  legacyConfig: string;
  invalidConfig: string;
  notConfigured: string;
  migrate: string;
  reinstall: string;
  alreadyConfigured: string;
  allAvailableConfigured: string;
  codexBasicHint: string;
  notSupportedYet: string;
  basicTracking: string;
  unknown: string;
  nativeHook: string;
  claudeIntegrationHint: string;
  installSuccess: string;
  codexInstallSuccess: string;
  close: string;
  quit: string;
  clearHistory: string;
  showPanel: string;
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
    sendLocalStatus: "AgentChime is listening for local agent and terminal task signals.",
    open: "Open",
    showWidget: "Show Widget",
    hideWidget: "Hide Widget",
    hidePanel: "Hide Panel",
    clear: "Clear",
    languageLabel: "Language",
    language: "中文",
    settings: "Settings",
    general: "General",
    appearance: "Appearance",
    advanced: "Advanced",
    colorMode: "Color mode",
    colorModeDetail: "Choose light, dark, or system color mode.",
    themeSystem: "System",
    themeLight: "Light",
    themeDark: "Dark",
    windowBehavior: "Window close behavior",
    hideToTray: "Hide to tray",
    interfaceScale: "Interface scale",
    comfortable: "Comfortable",
    integrations: "Integrations",
    connectAgents: "Connect agents",
    enable: "Enable",
    sendTestSignal: "Send test signal",
    oneClickConfigure: "One-click configure",
    configured: "Configured",
    legacyConfig: "Legacy config",
    invalidConfig: "Invalid config",
    notConfigured: "Not configured",
    migrate: "Migrate",
    reinstall: "Reinstall",
    alreadyConfigured: "This integration is already connected.",
    allAvailableConfigured: "All currently supported integrations are already configured.",
    codexBasicHint: "Codex CLI is currently available through basic command wrapper tracking.",
    notSupportedYet: "This integration is not configurable yet.",
    basicTracking: "Basic tracking",
    unknown: "Unknown",
    nativeHook: "Native hook",
    claudeIntegrationHint: "Enable Claude Code hooks so AgentChime can detect waiting, running, and completed states.",
    installSuccess: "Claude Code integration enabled.",
    codexInstallSuccess: "Codex CLI wrapper installed. Start Codex with agentchime-codex.",
    close: "Close",
    quit: "Quit",
    clearHistory: "Clear History",
    showPanel: "Show Panel",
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
    sendLocalStatus: "AgentChime 正在等待本地 agent 或终端任务上报状态。",
    open: "打开",
    showWidget: "显示浮窗",
    hideWidget: "隐藏浮窗",
    hidePanel: "隐藏面板",
    clear: "清空",
    languageLabel: "语言",
    language: "English",
    settings: "设置",
    general: "通用",
    appearance: "外观",
    advanced: "高级",
    colorMode: "颜色模式",
    colorModeDetail: "选择浅色、深色或跟随系统。",
    themeSystem: "跟随系统",
    themeLight: "浅色",
    themeDark: "深色",
    windowBehavior: "窗口关闭行为",
    hideToTray: "隐藏到托盘",
    interfaceScale: "界面缩放",
    comfortable: "舒适",
    integrations: "集成",
    connectAgents: "连接 agents",
    enable: "启用",
    sendTestSignal: "发送测试信号",
    oneClickConfigure: "一键配置",
    configured: "已配置",
    legacyConfig: "旧配置",
    invalidConfig: "配置损坏",
    notConfigured: "未配置",
    migrate: "迁移",
    reinstall: "重新安装",
    alreadyConfigured: "这个集成已经连接。",
    allAvailableConfigured: "当前支持的集成都已经配置完成。",
    codexBasicHint: "Codex CLI 当前通过命令 wrapper 提供基础追踪。",
    notSupportedYet: "这个集成暂时还不能配置。",
    basicTracking: "基础追踪",
    unknown: "未检测",
    nativeHook: "原生 hook",
    claudeIntegrationHint: "启用 Claude Code hooks 后，AgentChime 可以识别等待、运行和完成状态。",
    installSuccess: "Claude Code 集成已启用。",
    codexInstallSuccess: "Codex CLI wrapper 已安装，之后使用 agentchime-codex 启动 Codex。",
    close: "关闭",
    quit: "退出",
    clearHistory: "清空历史",
    showPanel: "显示面板",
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
  title: "AgentChime",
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
    return <TrayMenuView sessions={sessions} t={t} />;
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

        <AgentChimeMark state={session.state} onClick={showPanelFromWidget} />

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
          <button className="widget-close" type="button" aria-label={t.close} onClick={hideWidgetFromWidget} />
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

function TrayMenuView({ sessions, t }: { sessions: AgentSession[]; t: Messages }) {
  const counts = getStateCounts(sessions);
  const prioritySession = sessions[0] ?? idleSession;
  const activeCount = sessions.length;

  React.useEffect(() => {
    document.body.dataset.view = "menu";
  }, []);

  const runAndHide = (action: () => Promise<unknown>) => {
    action()
      .catch((error) => console.error("AgentChime menu action failed", error))
      .finally(() => invoke("hide_menu").catch(console.error));
  };

  const openSettingsFromMenu = () => {
    window.localStorage.setItem("agentchime.pendingSettingsOpen", String(Date.now()));
    runAndHide(() => invoke("show_settings"));
  };

  const clearSessions = () =>
    invoke("clear_sessions", { request: {} }).catch((error) => {
      console.error("Failed to clear AgentChime sessions", error);
    });

  return (
    <main className="tray-menu-shell">
      <section className="tray-menu" aria-label="AgentChime tray menu">
        <header className="tray-menu-header">
          <AgentChimeMark className="tray-menu-mark" state={prioritySession.state} />
          <div>
            <strong>AgentChime</strong>
            <span>{formatTraySummary(counts, prioritySession, t)}</span>
          </div>
        </header>

        <section className="tray-current-card" data-state={prioritySession.state}>
          <span className={`state-dot ${prioritySession.state}`} aria-hidden="true" />
          <div>
            <strong>{prioritySession.title}</strong>
            <span>
              {t.stateLabels[prioritySession.state]} · {formatWidgetDetail(prioritySession, t)}
            </span>
          </div>
          <small>{activeCount > 0 ? activeCount : 0}</small>
        </section>

        <section className="tray-menu-actions primary">
          <button type="button" onClick={() => runAndHide(() => invoke("show_panel"))}>
            <span className="menu-icon menu-icon-panel" aria-hidden="true" />
            {t.showPanel}
          </button>
          <button type="button" onClick={() => runAndHide(() => invoke("show_widget"))}>
            <span className="menu-icon menu-icon-widget" aria-hidden="true" />
            {t.showWidget}
          </button>
          <button type="button" onClick={() => runAndHide(clearSessions)}>
            <span className="menu-icon menu-icon-clear" aria-hidden="true" />
            {t.clear}
          </button>
        </section>

        <footer className="tray-menu-footer">
          <button type="button" onClick={openSettingsFromMenu}>
            <span className="menu-icon menu-icon-settings" aria-hidden="true" />
            {t.settings}
          </button>
          <button type="button" onClick={() => invoke("quit_app").catch(console.error)}>
            <span className="menu-icon menu-icon-quit" aria-hidden="true" />
            {t.quit}
          </button>
        </footer>
      </section>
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
  const [settingsInitialTab, setSettingsInitialTab] = React.useState<SettingsTab>("general");
  const [history, setHistory] = useHistory();
  const [settings, setSettings] = useAppSettings();
  const visibleSessions = sessions.length > 0 ? sessions : [idleSession];

  useTheme(settings.appearance.theme);

  React.useEffect(() => {
    const openPendingSettings = () => {
      const pendingAt = window.localStorage.getItem("agentchime.pendingSettingsOpen");
      if (!pendingAt) {
        return;
      }

      window.localStorage.removeItem("agentchime.pendingSettingsOpen");
      setSettingsInitialTab("general");
      setSettingsOpen(true);
    };

    const unlisten = listen("agentchime-open-settings", () => {
      setSettingsInitialTab("general");
      setSettingsOpen(true);
    });

    openPendingSettings();
    window.addEventListener("focus", openPendingSettings);
    window.addEventListener("storage", openPendingSettings);

    return () => {
      window.removeEventListener("focus", openPendingSettings);
      window.removeEventListener("storage", openPendingSettings);
      unlisten.then((dispose) => dispose()).catch(console.error);
    };
  }, []);

  const clearCurrentView = () => {
    if (panelMode === "history") {
      clearHistory().then(setHistory).catch((error) => {
        console.error("Failed to clear AgentChime history", error);
      });
      return;
    }

    invoke("clear_sessions", { request: {} }).catch((error) => {
      console.error("Failed to clear AgentChime sessions", error);
    });
  };

  return (
    <main className="panel-shell" lang={locale === "zh" ? "zh-CN" : "en"}>
      <section className="panel" aria-label="AgentChime status panel">
        <header className="panel-header">
          <div className="brand-line">
            <AgentChimeMark className="panel-mark" state={prioritySession.state} />
            <div>
              <h1>AgentChime</h1>
              <p>{t.appSubtitle}</p>
            </div>
          </div>
          <div className="panel-window-actions">
            <button
              className="connect-button"
              aria-label={t.connectAgents}
              title={t.connectAgents}
              type="button"
              onClick={() => {
                setSettingsInitialTab("integrations");
                setSettingsOpen(true);
              }}
            >
              <span className="connect-radar" aria-hidden="true" />
            </button>
            <button
              className="panel-icon-button settings-icon"
              aria-label={t.settings}
              type="button"
              onClick={() => {
                setSettingsInitialTab("general");
                setSettingsOpen(true);
              }}
            />
            <button className="panel-icon-button close-icon" aria-label={t.close} type="button" onClick={() => invoke("hide_panel")} />
          </div>
        </header>

        <section className="agents-head" aria-label="Agent status summary">
          <div className="panel-tabs" role="tablist" aria-label="AgentChime views">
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
            <button className="receiver-icon" aria-label={t.localReceiver} type="button" onClick={() => setSettingsOpen(true)} />
            <button className="notification-icon" aria-label={t.notificationSettings} type="button" onClick={() => setSettingsOpen(true)} />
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
            initialTab={settingsInitialTab}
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

function AgentChimeMark({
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
      className={`agentchime-mark ${className}`.trim()}
      aria-hidden="true"
      data-state={state}
      onClick={onClick}
    >
      <img alt="" draggable={false} src={agentchimeMarkUrl} />
    </span>
  );
}

function SettingsDialog({
  initialTab,
  locale,
  settings,
  setLocale,
  setSettings,
  t,
  onClose,
}: {
  initialTab: SettingsTab;
  locale: Locale;
  settings: AppSettings;
  setLocale: React.Dispatch<React.SetStateAction<Locale>>;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  t: Messages;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = React.useState<SettingsTab>(initialTab);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const updateNotification = (key: keyof AppSettings["notifications"], value: boolean) => {
    setSettings((currentSettings) => ({
      ...currentSettings,
      notifications: {
        ...currentSettings.notifications,
        [key]: value,
      },
    }));
  };
  const updateTheme = (theme: ThemePreference) => {
    setSettings((currentSettings) => ({
      ...currentSettings,
      appearance: {
        ...currentSettings.appearance,
        theme,
      },
    }));
  };

  return (
    <div className="settings-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="settings-dialog settings-dialog-wide"
        aria-label="AgentChime settings"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="settings-header">
          <div className="settings-title">
            <AgentChimeMark className="settings-mark" state="idle" />
            <div>
              <h2>{t.settings}</h2>
              <p>{t.appSubtitle}</p>
            </div>
          </div>
          <button className="settings-close-button" type="button" onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}>
            {t.close}
          </button>
        </header>

        <div className="settings-layout">
          <nav className="settings-nav" aria-label={t.settings}>
            <SettingsNavButton active={activeTab === "general"} icon="general" label={t.general} onClick={() => setActiveTab("general")} />
            <SettingsNavButton active={activeTab === "appearance"} icon="appearance" label={t.appearance} onClick={() => setActiveTab("appearance")} />
            <SettingsNavButton active={activeTab === "integrations"} icon="integrations" label={t.integrations} onClick={() => setActiveTab("integrations")} />
            <SettingsNavButton active={activeTab === "notifications"} icon="notifications" label={t.notificationSettings} onClick={() => setActiveTab("notifications")} />
            <SettingsNavButton active={activeTab === "advanced"} icon="advanced" label={t.advanced} onClick={() => setActiveTab("advanced")} />
          </nav>

          <div className="settings-pages">
            {activeTab === "general" ? (
              <SettingsPage>
                <SettingsRow label={t.languageLabel} detail={t.languageLabel}>
                  <select value={locale} onChange={(event) => setLocale(event.target.value as Locale)}>
                    <option value="zh">简体中文</option>
                    <option value="en">English</option>
                  </select>
                </SettingsRow>
                <SettingsRow label={t.windowBehavior} detail={t.hidePanel}>
                  <select value="tray" disabled>
                    <option value="tray">{t.hideToTray}</option>
                  </select>
                </SettingsRow>
              </SettingsPage>
            ) : null}

            {activeTab === "appearance" ? (
              <SettingsPage>
                <SettingsRow label={t.colorMode} detail={t.colorModeDetail}>
                  <select value={settings.appearance.theme} onChange={(event) => updateTheme(event.target.value as ThemePreference)}>
                    <option value="system">{t.themeSystem}</option>
                    <option value="light">{t.themeLight}</option>
                    <option value="dark">{t.themeDark}</option>
                  </select>
                </SettingsRow>
                <SettingsRow label={t.interfaceScale} detail={t.comfortable}>
                  <select value="100" disabled>
                    <option value="100">100%</option>
                  </select>
                </SettingsRow>
              </SettingsPage>
            ) : null}

            {activeTab === "integrations" ? (
              <SettingsPage>
                <InlineIntegrations t={t} />
              </SettingsPage>
            ) : null}

            {activeTab === "notifications" ? (
              <SettingsPage>
                <ToggleRow checked={settings.notifications.waiting} label={t.notifyWaiting} onChange={(value) => updateNotification("waiting", value)} />
                <ToggleRow checked={settings.notifications.completed} label={t.notifyCompleted} onChange={(value) => updateNotification("completed", value)} />
                <ToggleRow checked={settings.notifications.failed} label={t.notifyFailed} onChange={(value) => updateNotification("failed", value)} />
              </SettingsPage>
            ) : null}

            {activeTab === "advanced" ? (
              <SettingsPage>
                <SettingsRow label={t.localReceiver} detail={t.endpoint}>
                  <code>{EVENT_SERVER_URL}</code>
                </SettingsRow>
                <div className="settings-section">
                  <h3>{t.cleanupRules}</h3>
                  <ul className="settings-list">
                    <li>{t.completedCleanup}</li>
                    <li>{t.waitingCleanup}</li>
                    <li>{t.runningCleanup}</li>
                    <li>{t.failedCleanup}</li>
                  </ul>
                </div>
              </SettingsPage>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}

function SettingsNavButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button className={active ? "active" : ""} type="button" onClick={onClick} aria-label={label}>
      <span className={`settings-nav-symbol settings-nav-${icon}`} aria-hidden="true" />
      <b>{label}</b>
    </button>
  );
}

function SettingsPage({ children }: { children: React.ReactNode }) {
  return <div className="settings-page">{children}</div>;
}

function SettingsRow({
  children,
  detail,
  label,
}: {
  children: React.ReactNode;
  detail: string;
  label: string;
}) {
  return (
    <div className="settings-row">
      <div>
        <strong>{label}</strong>
        <span>{detail}</span>
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  );
}

function InlineIntegrations({ t }: { t: Messages }) {
  const [integrations, setIntegrations] = useIntegrationStatuses();
  const [statusMessage, setStatusMessage] = React.useState("");
  const claude = integrations.find((integration) => integration.id === "claude-code") ?? null;
  const codex = integrations.find((integration) => integration.id === "codex-cli") ?? null;
  const firstPendingIntegration =
    integrations.find((integration) => isConfigurableIntegration(integration) && integration.state !== "configured") ??
    null;
  const primaryActionLabel = firstPendingIntegration
    ? t.oneClickConfigure
    : t.allAvailableConfigured;
  const primaryDisabled = !firstPendingIntegration;

  const installClaude = () => {
    if (claude?.state === "configured") {
      setStatusMessage(t.alreadyConfigured);
      return;
    }

    setStatusMessage("");
    invoke<IntegrationStatus>("install_claude_code_integration")
      .then((nextClaude) => {
        setIntegrations((currentIntegrations) =>
          currentIntegrations.map((integration) =>
            integration.id === nextClaude.id ? nextClaude : integration,
          ),
        );
        setStatusMessage(t.installSuccess);
      })
      .catch((error) => {
        setStatusMessage(String(error));
      });
  };

  const installCodex = () => {
    if (codex?.state === "configured") {
      setStatusMessage(t.alreadyConfigured);
      return;
    }

    setStatusMessage("");
    invoke<IntegrationStatus>("install_codex_cli_integration")
      .then((nextCodex) => {
        setIntegrations((currentIntegrations) =>
          currentIntegrations.map((integration) =>
            integration.id === nextCodex.id ? nextCodex : integration,
          ),
        );
        setStatusMessage(t.codexInstallSuccess);
      })
      .catch((error) => {
        setStatusMessage(String(error));
      });
  };

  const runIntegrationAction = (integration: IntegrationStatus) => {
    if (integration.id === "claude-code") {
      installClaude();
      return;
    }

    if (integration.id === "codex-cli") {
      installCodex();
      return;
    }

    setStatusMessage(t.notSupportedYet);
  };

  const configureAvailableIntegrations = () => {
    if (!firstPendingIntegration) {
      setStatusMessage(t.allAvailableConfigured);
      return;
    }

    runIntegrationAction(firstPendingIntegration);
  };

  const sendTestSignal = () => {
    setStatusMessage("");
    invoke("emit_status_event", {
      event: {
        id: "agentchime-test-signal",
        source: "custom",
        state: "waiting",
        title: "AgentChime Test",
        detail: "Waiting test signal from Integrations",
        updatedAt: "",
      },
    }).catch((error) => {
      setStatusMessage(String(error));
    });
  };

  return (
    <section className="settings-inline-integrations" aria-label={t.integrations}>
      <div className="integration-cards inline">
        {integrations.map((integration) => (
          <article
            className="integration-card settings-integration-card"
            data-source={integration.id}
            data-state={integration.state}
            key={integration.id}
          >
            <span className="integration-product-icon" aria-hidden="true" />
            <div className="integration-card-main">
              <span className="integration-card-kicker">{integrationCapabilityLabel(integration, t)}</span>
              <strong>{integration.name}</strong>
              <span className="integration-card-detail">{integration.detail}</span>
            </div>
            <b className={`integration-status-pill ${integration.state}`}>
              <span className={`integration-dot ${integration.state}`} aria-hidden="true" />
              {integrationStateLabel(integration.state, t)}
            </b>
            {isConfigurableIntegration(integration) ? (
              <button
                className="integration-row-action"
                disabled={integration.state === "configured"}
                type="button"
                onClick={() => runIntegrationAction(integration)}
              >
                {integrationActionLabel(integration, t)}
              </button>
            ) : null}
          </article>
        ))}
      </div>

      <div className="integration-actions inline">
        <button type="button" disabled={primaryDisabled} onClick={configureAvailableIntegrations}>
          {primaryActionLabel}
        </button>
        <button type="button" onClick={sendTestSignal}>
          {t.sendTestSignal}
        </button>
      </div>

      {statusMessage ? <p className="integration-message inline">{statusMessage}</p> : null}
    </section>
  );
}

function IntegrationsDialog({ t, onClose }: { t: Messages; onClose: () => void }) {
  const [integrations, setIntegrations] = useIntegrationStatuses();
  const [selectedIntegrationId, setSelectedIntegrationId] = React.useState<IntegrationStatus["id"] | null>(null);
  const [statusMessage, setStatusMessage] = React.useState("");
  const claude = integrations.find((integration) => integration.id === "claude-code");
  const selectedIntegration =
    integrations.find((integration) => integration.id === selectedIntegrationId) ?? null;
  const primaryActionLabel = integrationActionLabel(selectedIntegration, t);

  const installClaude = () => {
    setStatusMessage("");
    invoke<IntegrationStatus>("install_claude_code_integration")
      .then((nextClaude) => {
        setIntegrations((currentIntegrations) =>
          currentIntegrations.map((integration) =>
            integration.id === nextClaude.id ? nextClaude : integration,
          ),
        );
        setStatusMessage(t.installSuccess);
      })
      .catch((error) => {
        setStatusMessage(String(error));
      });
  };

  const runPrimaryAction = () => {
    if (!selectedIntegration) {
      if (!claude || claude.state === "configured") {
        setStatusMessage(t.allAvailableConfigured);
        return;
      }

      installClaude();
      return;
    }

    if (selectedIntegration.id === "claude-code") {
      if (selectedIntegration.state === "configured") {
        setStatusMessage(t.alreadyConfigured);
        return;
      }

      installClaude();
      return;
    }

    if (selectedIntegration.id === "codex-cli") {
      setStatusMessage(t.codexBasicHint);
      return;
    }

    setStatusMessage(t.notSupportedYet);
  };

  const sendTestSignal = () => {
    setStatusMessage("");
    invoke("emit_status_event", {
      event: {
        id: "agentchime-test-signal",
        source: "custom",
        state: "waiting",
        title: "AgentChime Test",
        detail: "Waiting test signal from Integrations",
        updatedAt: "",
      },
    }).catch((error) => {
      setStatusMessage(String(error));
    });
  };

  return (
    <div className="settings-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="settings-dialog integrations-dialog"
        aria-label={t.integrations}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="settings-header">
          <div className="settings-title">
            <span className="integration-header-icon" aria-hidden="true">
              <span className="connect-radar" />
            </span>
            <div>
              <h2>{t.integrations}</h2>
              <p>{t.claudeIntegrationHint}</p>
            </div>
          </div>
          <button type="button" onClick={onClose}>
            {t.close}
          </button>
        </header>

        <div className="integration-cards">
          {integrations.map((integration) => (
            <button
              className={`integration-card ${selectedIntegrationId === integration.id ? "selected" : ""}`}
              data-source={integration.id}
              data-state={integration.state}
              key={integration.id}
              type="button"
              onClick={() =>
                setSelectedIntegrationId((currentId) =>
                  currentId === integration.id ? null : integration.id,
                )
              }
            >
              <span className="integration-product-icon" aria-hidden="true" />
              <div className="integration-card-main">
                <span className="integration-card-kicker">{integrationCapabilityLabel(integration, t)}</span>
                <strong>{integration.name}</strong>
                <p>{integrationSummary(integration, t)}</p>
                <span className="integration-card-detail">{integration.detail}</span>
              </div>
              <b className={`integration-status-pill ${integration.state}`}>
                <span className={`integration-dot ${integration.state}`} aria-hidden="true" />
                {integrationStateLabel(integration.state, t)}
              </b>
            </button>
          ))}
        </div>

        <div className="integration-actions">
          <button type="button" onClick={runPrimaryAction}>
            {primaryActionLabel}
          </button>
          <button type="button" onClick={sendTestSignal}>
            {t.sendTestSignal}
          </button>
        </div>

        {statusMessage ? <p className="integration-message">{statusMessage}</p> : null}
      </section>
    </div>
  );
}

function AgentStatusRow({ session, t }: { session: AgentSession; t: Messages }) {
  const timestamp = formatUpdatedAt(session.updatedAt);

  return (
    <article className="agent-card" data-state={session.state}>
      <span className="agent-card-signal" aria-hidden="true">
        <span className={`state-dot ${session.state}`} />
      </span>
      <div className="agent-card-main">
        <span className="agent-source-pill">{sourceLabel(session.source)}</span>
        <h2>{session.title}</h2>
        <p>
          <span className="agent-state-label">{t.stateLabels[session.state]}</span>
          {session.detail ? <span className="agent-detail"> · {session.detail}</span> : null}
        </p>
      </div>
      <div className="agent-card-meta">
        <span className={`agent-state-pill ${session.state}`}>
          <span className={`state-dot ${session.state}`} aria-hidden="true" />
          {t.stateLabels[session.state]}
        </span>
        <strong>{timestamp}</strong>
        {session.state === "completed" ? <span className="agent-done" aria-label="completed" /> : null}
      </div>
    </article>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <article className="empty-state">
      <span className="empty-state-orbit" aria-hidden="true">
        <span className="state-dot idle" />
      </span>
      <div className="empty-state-copy">
        <h2>{title}</h2>
        <p>{detail}</p>
        <div className="empty-state-pills" aria-hidden="true">
          <span>Local</span>
          <span>Tray</span>
          <span>Widget</span>
        </div>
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
    const savedLocale = window.localStorage.getItem("agentchime.locale");
    return savedLocale === "zh" ? "zh" : "en";
  });

  React.useEffect(() => {
    window.localStorage.setItem("agentchime.locale", locale);
  }, [locale]);

  return [locale, setLocale] as const;
}

function useAppSettings() {
  const [settings, setSettings] = React.useState<AppSettings>(() => {
    const savedSettings = window.localStorage.getItem("agentchime.settings");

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
        if (isMounted && !window.localStorage.getItem("agentchime.settings")) {
          setSettings(normalizeSettings(backendSettings));
        }
      })
      .catch((error) => {
        console.error("Failed to load AgentChime settings", error);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  React.useEffect(() => {
    window.localStorage.setItem("agentchime.settings", JSON.stringify(settings));
    invoke("update_app_settings", { settings }).catch((error) => {
      console.error("Failed to update AgentChime settings", error);
    });
  }, [settings]);

  return [settings, setSettings] as const;
}

function useTheme(theme: ThemePreference) {
  React.useEffect(() => {
    const applyTheme = () => {
      const resolvedTheme =
        theme === "system"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : theme;

      document.body.dataset.theme = resolvedTheme;
    };

    applyTheme();

    if (theme !== "system") {
      return;
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", applyTheme);

    return () => {
      media.removeEventListener("change", applyTheme);
    };
  }, [theme]);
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
          console.error("Failed to load AgentChime sessions", error);
        });
    };

    loadSessions();
    const refreshInterval = window.setInterval(loadSessions, 1000);

    const unlisten = listen<AgentSession[]>("agentchime-sessions-updated", (event) => {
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
          console.error("Failed to load AgentChime history", error);
        });
    };

    loadHistory();
    const refreshInterval = window.setInterval(loadHistory, 2000);

    const unlisten = listen<AgentSession[]>("agentchime-history-updated", (event) => {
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

function useIntegrationStatuses() {
  const [integrations, setIntegrations] = React.useState<IntegrationStatus[]>(defaultIntegrations());

  React.useEffect(() => {
    let isMounted = true;

    const loadIntegrations = () => {
      invoke<IntegrationStatus[]>("get_integration_statuses")
        .then((nextIntegrations) => {
          if (isMounted) {
            setIntegrations(nextIntegrations);
          }
        })
        .catch((error) => {
          console.error("Failed to load AgentChime integration statuses", error);
        });
    };

    loadIntegrations();
    const refreshInterval = window.setInterval(loadIntegrations, 5000);

    return () => {
      isMounted = false;
      window.clearInterval(refreshInterval);
    };
  }, []);

  return [integrations, setIntegrations] as const;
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
            .catch((error) => console.error("Failed to restore AgentChime widget position", error));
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

  invoke("start_widget_drag").catch((error) => console.error("Failed to drag AgentChime widget", error));
}

function showPanelFromWidget(event: React.MouseEvent<HTMLElement>) {
  event.stopPropagation();
  invoke("show_panel").catch((error) => console.error("Failed to show AgentChime panel", error));
}

function hideWidgetFromWidget(event: React.MouseEvent<HTMLButtonElement>) {
  event.stopPropagation();
  invoke("hide_widget").catch((error) => console.error("Failed to hide AgentChime widget", error));
}

function defaultSettings(): AppSettings {
  return {
    notifications: {
      waiting: true,
      completed: true,
      failed: true,
    },
    appearance: {
      theme: "light",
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
  const appearance = (
    candidate.appearance && typeof candidate.appearance === "object"
      ? candidate.appearance
      : {}
  ) as Partial<AppSettings["appearance"]>;
  const theme =
    appearance.theme === "light" || appearance.theme === "dark" || appearance.theme === "system"
      ? appearance.theme
      : fallback.appearance.theme;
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
    appearance: {
      theme,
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

function formatTraySummary(
  counts: Record<AgentState, number>,
  prioritySession: AgentSession,
  t: Messages,
) {
  if (counts.failed > 0) {
    return `${counts.failed} ${t.stateLabels.failed}`;
  }

  if (counts.waiting > 0) {
    return `${counts.waiting} ${t.stateLabels.waiting}`;
  }

  return formatWidgetDetail(prioritySession, t);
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

function defaultIntegrations(): IntegrationStatus[] {
  return [
    {
      id: "claude-code",
      name: "Claude Code",
      state: "unknown",
      detail: "Checking settings",
    },
    {
      id: "codex-cli",
      name: "Codex CLI",
      state: "basic",
      detail: "Basic process tracking",
    },
    {
      id: "gemini-cli",
      name: "Gemini CLI",
      state: "not-configured",
      detail: "Not configured",
    },
  ];
}

function integrationStateLabel(state: IntegrationState, t: Messages) {
  switch (state) {
    case "configured":
      return t.configured;
    case "legacy":
      return t.legacyConfig;
    case "not-configured":
      return t.notConfigured;
    case "invalid":
      return t.invalidConfig;
    case "basic":
      return t.basicTracking;
    case "unknown":
      return t.unknown;
  }
}

function integrationCapabilityLabel(integration: IntegrationStatus, t: Messages) {
  if (integration.id === "claude-code") {
    return t.nativeHook;
  }

  if (integration.id === "codex-cli") {
    return t.basicTracking;
  }

  return t.notSupportedYet;
}

function integrationSummary(integration: IntegrationStatus, t: Messages) {
  const zh = t.settings === "设置";

  if (integration.id === "claude-code") {
    if (integration.state === "configured") {
      return zh
        ? "已连接 Claude Code hooks，可识别等待、运行和完成状态。"
        : "Claude Code hooks are connected for waiting, running, and completed states.";
    }

    if (integration.state === "legacy") {
      return zh
        ? "检测到旧配置，可以重新启用 AgentChime hook。"
        : "A legacy hook was found and can be replaced with AgentChime.";
    }

    if (integration.state === "invalid") {
      return zh
        ? "Claude settings.json 当前不可读取，需要先修复配置。"
        : "Claude settings.json cannot be read and needs attention first.";
    }

    return zh
      ? "推荐优先启用，开启后能获得最准确的 Claude Code 状态。"
      : "Recommended first. Enable it for the most accurate Claude Code status.";
  }

  if (integration.id === "codex-cli") {
    return zh
      ? "当前提供命令包装和进程生命周期追踪，等待识别仍是后续方向。"
      : "Currently supports command wrapper and process lifecycle tracking.";
  }

  return zh
    ? "暂未开放配置，后续会接入 Gemini CLI 的更准确状态信号。"
    : "Configuration is not available yet; native Gemini CLI signals are planned later.";
}

function integrationActionLabel(integration: IntegrationStatus | null, t: Messages) {
  if (!integration) {
    return t.oneClickConfigure;
  }

  if (integration.id === "claude-code") {
    if (integration.state === "configured") {
      return t.configured;
    }

    if (integration.state === "legacy") {
      return `${t.migrate} Claude Code`;
    }

    return `${t.enable} Claude Code`;
  }

  if (integration.id === "codex-cli") {
    if (integration.state === "configured") {
      return t.configured;
    }

    return `${t.enable} Codex`;
  }

  return t.notSupportedYet;
}

function isConfigurableIntegration(integration: IntegrationStatus) {
  return integration.id === "claude-code" || integration.id === "codex-cli";
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
