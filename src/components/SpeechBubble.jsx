import React, { useEffect, useState } from 'react';
import './SpeechBubble.css';

function GoogleChatIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="sb-app-svg">
      <path fill="#00AC47" d="M6 7.5A5.5 5.5 0 0 1 11.5 2h9A5.5 5.5 0 0 1 26 7.5V16a5.5 5.5 0 0 1-5.5 5.5H15l-5.8 5.2c-.8.7-2.2.2-2.2-.9v-4.5A5.5 5.5 0 0 1 2 16V7.5h4Z" />
      <path fill="#00832D" d="M7 21.3V13h19v3a5.5 5.5 0 0 1-5.5 5.5H15l-5.8 5.2c-.8.7-2.2.2-2.2-.9v-4.5Z" opacity=".9" />
      <rect width="14" height="2.3" x="9" y="9" fill="#fff" rx="1.15" />
      <rect width="10" height="2.3" x="9" y="14" fill="#fff" opacity=".9" rx="1.15" />
    </svg>
  );
}

function BrainyIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="sb-app-svg">
      <rect width="24" height="20" x="4" y="6" fill="#07111f" rx="10" />
      <circle cx="12" cy="16" r="3.4" fill="#5eead4" />
      <circle cx="20" cy="16" r="3.4" fill="#5eead4" />
      <path fill="none" stroke="#bae6fd" strokeLinecap="round" strokeWidth="1.8" d="M12 22c2.3 1.4 5.7 1.4 8 0" />
    </svg>
  );
}

// ChatIcon — outline speech bubble
function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="sb-icon-svg">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

// CloseIcon — X
function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="sb-icon-svg">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export default function SpeechBubble({ notification, onDismiss }) {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  // space   — name of the channel/space e.g. "Design Team"
  // sender  — person's name e.g. "Sarah Miller"
  // message — the message text
  // source  — app name, used to pick the logo
  const {
    title = '',
    message,
    source,
    raw = {},
  } = notification;

  const isGoogle = (source || '').toLowerCase().includes('google');
  const spaceLabel = notification.space || notification.spaceName || raw.spaceDisplayName || deriveSpaceFromTitle(title) || raw.spaceName;
  const isDirectMessage = isGoogle && (
    /^new direct message$/i.test(stripLeadingSymbol(title)) ||
    /^dm from\s+/i.test(stripLeadingSymbol(title)) ||
    /^direct message$/i.test(String(notification.space || raw.spaceDisplayName || ''))
  );
  const sender = (
    cleanDisplayName(notification.sender) ||
    cleanDisplayName(raw.sender) ||
    cleanDisplayName(deriveSenderFromTitle(title)) ||
    cleanDisplayName(deriveSenderFromSpace(notification.space || raw.spaceDisplayName || '', isDirectMessage))
  );
  const space = cleanSpaceLabel(
    spaceLabel,
    sender
  );

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 16);
    return () => clearTimeout(t);
  }, []);

  const handleDismiss = () => {
    setExiting(true);
    setTimeout(onDismiss, 200);
  };

  const handleOpen = () => {
    window.open?.('https://chat.google.com', '_blank');
    handleDismiss();
  };

  return (
    <div
      className={`sb-root ${visible ? 'sb-visible' : ''} ${exiting ? 'sb-exiting' : ''}`}
      role="alert"
      aria-live="polite"
    >
      <div className="sb-card">
        {/* Top row: app icon · space + sender · chat · close */}
        <div className="sb-top">
          <div className="sb-app-icon">
            {isGoogle ? <GoogleChatIcon /> : <BrainyIcon />}
          </div>

          <div className="sb-meta">
            {space && <span className="sb-space">{space}</span>}
            {sender && <span className="sb-sender">{sender}</span>}
          </div>

          <div className="sb-btns">
            <button className="sb-icon-btn" onClick={handleOpen} aria-label="Open chat">
              <ChatIcon />
            </button>
            <button className="sb-icon-btn" onClick={handleDismiss} aria-label="Dismiss">
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="sb-sep" aria-hidden="true" />

        {/* Message body */}
        <div className="sb-body">
          <p className="sb-message">{message}</p>
        </div>
      </div>

      <div className="sb-tail" aria-hidden="true" />
    </div>
  );
}

function deriveSenderFromTitle(title) {
  const cleanTitle = stripLeadingSymbol(title);
  const dmMatch = cleanTitle.match(/^DM from\s+(.+)$/i);
  if (dmMatch) return dmMatch[1].trim();

  const mentionMatch = cleanTitle.match(/^(.+?)\s+mentioned you in\s+(.+)$/i);
  if (mentionMatch) return mentionMatch[1].trim();

  return '';
}

function deriveSpaceFromTitle(title) {
  const cleanTitle = stripLeadingSymbol(title);
  const mentionMatch = cleanTitle.match(/^(.+?)\s+mentioned you in\s+(.+)$/i);
  if (mentionMatch) return mentionMatch[2].trim();

  return '';
}

function deriveSenderFromSpace(spaceLabel, allowPlainLabel = false) {
  const text = String(spaceLabel || '').trim();
  if (!text) return '';

  const patterns = [
    /^Direct message with\s+(.+)$/i,
    /^DM with\s+(.+)$/i,
    /^Chat with\s+(.+)$/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) return match[1].trim();
  }

  if (allowPlainLabel && !isGenericDmLabel(text) && !isResourceName(text)) {
    return text;
  }

  return '';
}

function stripLeadingSymbol(value) {
  return String(value || '')
    .replace(/^[^\w@#]+/u, '')
    .trim();
}

function cleanDisplayName(value) {
  const text = String(value || '').trim();
  const normalized = text.toLowerCase();
  if (!text || normalized === '(unnamed)' || normalized === 'unnamed' || normalized === 'unknown' || normalized === 'someone' || isResourceName(text)) {
    return '';
  }
  return text;
}

function cleanSpaceLabel(value, sender) {
  const text = cleanDisplayName(value);
  if (!text) return sender ? 'Direct message' : '';
  if (sender && text === sender) return 'Direct message';
  return text;
}

function isGenericDmLabel(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'direct message' || normalized === 'dm' || normalized === 'chat';
}

function isResourceName(value) {
  return /^(users|spaces)\/[A-Za-z0-9_.@-]+$/.test(String(value || '').trim());
}
