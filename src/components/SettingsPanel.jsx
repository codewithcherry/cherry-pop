import React, { useEffect, useMemo, useState } from 'react';
import { useGoogleChat } from '../hooks/useGoogleChat';
import './SettingsPanel.css';

const TABS = [
  { id: 'google-chat', label: 'Google Chat' },
  { id: 'general', label: 'General' },
  { id: 'about', label: 'About' },
];

export default function SettingsPanel({ onClose }) {
  const [activeTab, setActiveTab] = useState('google-chat');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 10);
    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 220);
  };

  return (
    <div className={`settings-overlay ${visible ? 'visible' : ''}`} onClick={handleClose}>
      <div
        className="settings-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Brainy Settings"
      >
        <div className="settings-header">
          <div className="settings-brand">
            <span className="settings-logo">B</span>
            <span className="settings-title">Brainy</span>
          </div>
          <button className="settings-close-btn" onClick={handleClose} aria-label="Close settings">
            x
          </button>
        </div>

        <div className="settings-tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`settings-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="settings-body">
          {activeTab === 'google-chat' && <GoogleChatTab />}
          {activeTab === 'general' && <GeneralTab />}
          {activeTab === 'about' && <AboutTab />}
        </div>
      </div>
    </div>
  );
}

function GoogleChatTab() {
  const {
    status,
    spaces,
    loadingSpaces,
    authLoading,
    error,
    saveCredentials,
    authenticate,
    loadSpaces,
    toggleSpace,
    signOut,
  } = useGoogleChat();

  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [credsSaved, setCredsSaved] = useState(false);
  const [spaceView, setSpaceView] = useState('monitored');
  const [profileImgFailed, setProfileImgFailed] = useState(false);

  useEffect(() => {
    if (status.connected && spaces.length === 0) {
      loadSpaces();
    }
  }, [status.connected, spaces.length, loadSpaces]);

  useEffect(() => {
    setProfileImgFailed(false);
  }, [status.userProfile?.picture, status.userProfile?.pictureUrl]);

  const monitoredSet = useMemo(
    () => new Set(status.monitoredSpaces || []),
    [status.monitoredSpaces]
  );

  const monitoredSpaces = useMemo(
    () => spaces.filter((space) => monitoredSet.has(space.name)),
    [spaces, monitoredSet]
  );

  const unmonitoredSpaces = useMemo(
    () => spaces.filter((space) => !monitoredSet.has(space.name)),
    [spaces, monitoredSet]
  );

  const visibleSpaces = useMemo(() => {
    if (spaceView === 'all') return spaces;
    if (spaceView === 'unmonitored') return unmonitoredSpaces;
    return monitoredSpaces;
  }, [spaceView, spaces, monitoredSpaces, unmonitoredSpaces]);

  const handleSaveCreds = () => {
    if (!clientId.trim() || !clientSecret.trim()) return;
    saveCredentials(clientId.trim(), clientSecret.trim());
    setCredsSaved(true);
    setTimeout(() => setCredsSaved(false), 2000);
  };

  const profilePhoto = status.userProfile?.picture || status.userProfile?.pictureUrl || '';
  const profileName = status.userProfile?.name || 'User';
  const profileEmail = status.userProfile?.email || '';

  return (
    <div className="tab-content">
      {status.connected && status.userProfile ? (
        <div className="user-profile-card">
          <div className="user-profile-avatar">
            {profilePhoto && !profileImgFailed ? (
              <img
                src={profilePhoto}
                alt="avatar"
                className="user-avatar-img"
                referrerPolicy="no-referrer"
                onError={() => setProfileImgFailed(true)}
              />
            ) : (
              <span className="user-avatar-placeholder">{profileName.charAt(0).toUpperCase()}</span>
            )}
            <span className="connection-dot online" title="Connected" />
          </div>
          <div className="user-profile-info">
            <span className="user-profile-name">{profileName}</span>
            <span className="user-profile-email">{profileEmail}</span>
          </div>
        </div>
      ) : (
        <div className={`connection-badge ${status.connected ? 'connected' : 'disconnected'}`}>
          <span className="connection-dot" />
          <span>{status.connected ? 'Connected to Google Chat' : 'Not connected'}</span>
        </div>
      )}

      {error && (
        <div className="settings-error" role="alert">
          {error}
        </div>
      )}

      {!status.connected && (
        <>
          <section className="settings-section">
            <h3 className="settings-section-title">
              <span className="step-badge">1</span>
              OAuth2 Credentials
            </h3>
            <p className="settings-section-desc">
              Create a Google Cloud project, enable the <strong>Google Chat API</strong>, and create an OAuth 2.0 Desktop client.
              Set redirect URI to <code className="code-inline">http://localhost:9876/oauth2callback</code>.
            </p>
            <div className="settings-field">
              <label htmlFor="client-id">Client ID</label>
              <input
                id="client-id"
                type="text"
                className="settings-input"
                placeholder="XXXXXXXXX.apps.googleusercontent.com"
                value={clientId}
                onChange={(event) => setClientId(event.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="settings-field">
              <label htmlFor="client-secret">Client Secret</label>
              <input
                id="client-secret"
                type="password"
                className="settings-input"
                placeholder="****************"
                value={clientSecret}
                onChange={(event) => setClientSecret(event.target.value)}
                autoComplete="new-password"
              />
            </div>
            <button
              id="save-credentials-btn"
              className={`settings-btn secondary ${credsSaved ? 'success' : ''}`}
              onClick={handleSaveCreds}
              disabled={!clientId || !clientSecret}
            >
              {credsSaved ? 'Saved' : 'Save Credentials'}
            </button>
          </section>

          <section className="settings-section">
            <h3 className="settings-section-title">
              <span className="step-badge">2</span>
              Connect Account
            </h3>
            <p className="settings-section-desc">
              Open Google consent flow and grant read-only access for Chat notifications.
            </p>
            <button
              id="connect-google-chat-btn"
              className="settings-btn primary"
              onClick={authenticate}
              disabled={authLoading || !status.hasCredentials}
            >
              {authLoading ? (
                <>
                  <span className="spinner" />
                  Waiting for authorization...
                </>
              ) : (
                <>
                  <img
                    src="https://www.gstatic.com/images/branding/product/2x/chat_48dp.png"
                    alt=""
                    className="google-chat-icon"
                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                  />
                  Connect with Google Chat
                </>
              )}
            </button>
          </section>
        </>
      )}

      {status.connected && (
        <>
          <section className="settings-section">
            <div className="section-header-row">
              <h3 className="settings-section-title" style={{ marginBottom: 0 }}>
                <span className="step-badge">3</span>
                Monitor Spaces
              </h3>
              <button
                id="refresh-spaces-btn"
                className="settings-btn ghost small"
                onClick={loadSpaces}
                disabled={loadingSpaces}
              >
                {loadingSpaces ? <span className="spinner small" /> : 'Refresh'}
              </button>
            </div>
            <p className="settings-section-desc">
              Select monitored spaces. DMs are always on and do not require selection.
            </p>

            <div className="spaces-view-tabs" role="tablist" aria-label="Space filter tabs">
              <button
                className={`spaces-view-tab ${spaceView === 'monitored' ? 'active' : ''}`}
                onClick={() => setSpaceView('monitored')}
                role="tab"
                aria-selected={spaceView === 'monitored'}
              >
                Monitored ({monitoredSpaces.length})
              </button>
              <button
                className={`spaces-view-tab ${spaceView === 'unmonitored' ? 'active' : ''}`}
                onClick={() => setSpaceView('unmonitored')}
                role="tab"
                aria-selected={spaceView === 'unmonitored'}
              >
                Unmonitored ({unmonitoredSpaces.length})
              </button>
              <button
                className={`spaces-view-tab ${spaceView === 'all' ? 'active' : ''}`}
                onClick={() => setSpaceView('all')}
                role="tab"
                aria-selected={spaceView === 'all'}
              >
                All ({spaces.length})
              </button>
            </div>

            {loadingSpaces && spaces.length === 0 && (
              <div className="spaces-loading">
                <span className="spinner" /> Loading spaces...
              </div>
            )}

            {!loadingSpaces && spaces.length === 0 && (
              <div className="spaces-empty">
                No spaces found. Make sure your account has at least one Google Chat space.
              </div>
            )}

            <div className="spaces-list">
              {visibleSpaces.map((space) => {
                const isMonitored = monitoredSet.has(space.name);
                const isDM = space.type === 'DIRECT_MESSAGE';

                return (
                  <label
                    key={space.name}
                    id={`space-${space.name.replace('/', '-')}`}
                    className={`space-item ${isMonitored || isDM ? 'monitored' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={isMonitored || isDM}
                      onChange={() => {
                        if (!isDM) toggleSpace(space.name);
                      }}
                      className="space-checkbox"
                      disabled={isDM}
                    />
                    <span className="space-icon">{isDM ? 'DM' : 'SP'}</span>
                    <span className="space-name">{space.displayName}</span>
                    <span className="space-type-badge">{isDM ? 'Always On' : 'Space'}</span>
                  </label>
                );
              })}
            </div>

            <p className="monitoring-summary">
              Monitoring <strong>{monitoredSpaces.length}</strong> space{monitoredSpaces.length === 1 ? '' : 's'} plus all DMs.
            </p>
          </section>

          <section className="settings-section danger-zone">
            <button
              id="sign-out-btn"
              className="settings-btn danger"
              onClick={signOut}
            >
              Disconnect Google Chat
            </button>
          </section>
        </>
      )}
    </div>
  );
}

function GeneralTab() {
  const [settings, setSettings] = useState({
    focusMode: false,
    notificationsEnabled: true,
    soundEnabled: true,
    runAtStartup: false,
    apiKey: '',
  });

  useEffect(() => {
    window.electronAPI?.getSettings().then(setSettings).catch(() => {});
  }, []);

  const update = (key, value) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    window.electronAPI?.saveSettings(next);
  };

  return (
    <div className="tab-content">
      <section className="settings-section">
        <h3 className="settings-section-title">Behavior</h3>

        <label className="toggle-row">
          <div>
            <span className="toggle-label">Focus Mode</span>
            <span className="toggle-desc">Suppress all non-urgent notifications</span>
          </div>
          <button
            id="toggle-focus-mode"
            className={`toggle-switch ${settings.focusMode ? 'on' : ''}`}
            onClick={() => update('focusMode', !settings.focusMode)}
            role="switch"
            aria-checked={settings.focusMode}
          >
            <span className="toggle-knob" />
          </button>
        </label>

        <label className="toggle-row">
          <div>
            <span className="toggle-label">Notifications</span>
            <span className="toggle-desc">Show speech bubble alerts</span>
          </div>
          <button
            id="toggle-notifications"
            className={`toggle-switch ${settings.notificationsEnabled ? 'on' : ''}`}
            onClick={() => update('notificationsEnabled', !settings.notificationsEnabled)}
            role="switch"
            aria-checked={settings.notificationsEnabled}
          >
            <span className="toggle-knob" />
          </button>
        </label>

        <label className="toggle-row">
          <div>
            <span className="toggle-label">Run on startup</span>
            <span className="toggle-desc">Open this desktop app when your computer powers on</span>
          </div>
          <button
            id="toggle-run-at-startup"
            className={`toggle-switch ${settings.runAtStartup ? 'on' : ''}`}
            onClick={() => update('runAtStartup', !settings.runAtStartup)}
            role="switch"
            aria-checked={settings.runAtStartup}
          >
            <span className="toggle-knob" />
          </button>
        </label>
      </section>

      <section className="settings-section">
        <h3 className="settings-section-title">AI Integration</h3>
        <p className="settings-section-desc">
          Provide an OpenAI API key for smarter summarization and urgency parsing.
        </p>
        <div className="settings-field">
          <label htmlFor="api-key">OpenAI API Key</label>
          <input
            id="api-key"
            type="password"
            className="settings-input"
            placeholder="sk-proj-..."
            value={settings.apiKey || ''}
            onChange={(event) => update('apiKey', event.target.value)}
            autoComplete="new-password"
          />
        </div>
      </section>
    </div>
  );
}

function AboutTab() {
  return (
    <div className="tab-content">
      <div className="about-hero">
        <div className="about-avatar">B</div>
        <h2 className="about-name">Brainy</h2>
        <p className="about-version">v1.0.0</p>
      </div>
      <div className="about-description">
        <p>
          Brainy is a calm desktop companion that keeps you informed without derailing focus.
        </p>
      </div>
      <div className="about-links">
        <div className="about-stat">
          <span className="about-stat-label">Platform</span>
          <span className="about-stat-value">Electron + React</span>
        </div>
        <div className="about-stat">
          <span className="about-stat-label">Chat API</span>
          <span className="about-stat-value">Google Chat v1</span>
        </div>
        <div className="about-stat">
          <span className="about-stat-label">State</span>
          <span className="about-stat-value">Active</span>
        </div>
      </div>
    </div>
  );
}
