/**
 * Google Chat Integration Service
 *
 * V1 Scope:
 *   ONLY: direct @mentions of the authenticated user + DMs to the user.
 *   NO:   full workspace surveillance, unrestricted access.
 */

const { google } = require('googleapis');
const { shell }  = require('electron');
const { waitForOAuthCode, REDIRECT_URI } = require('./auth-server');

// ─── Constants ─────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 30_000;
const MAX_RESULTS      = 25;
const RECENT_MESSAGE_WINDOW_MS = 5 * 60_000;

const URGENCY_KEYWORDS = [
  'urgent', 'asap', 'critical', 'emergency', 'broken', 'down', 'prod',
  'production', 'outage', 'crash', 'error', 'blocker', 'deadline', 'important',
];

// ─── OAuth2 Scopes ─────────────────────────────────────────────────────────

const SCOPES = [
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
];

// ─── GoogleChatService ─────────────────────────────────────────────────────

class GoogleChatService {
  constructor(store, mainWindow, aiService) {
    this.store      = store;
    this.mainWindow = mainWindow;
    this.aiService  = aiService;

    this.oauth2Client      = null;
    this.chatClient        = null;
    this.pollTimer         = null;
    this.isRunning         = false;

    // spaceName (e.g. "spaces/ABCXYZ") → ISO createTime of last processed message
    this.lastMessageTimestamps = {};

    // Resource names of spaces the user chose to monitor
    this.monitoredSpaces = [];

    // { "spaces/ABCXYZ": "My Team Space" }
    this.spaceDisplayNames = {};
    this.spaceTypes        = {};
    this.memberNames       = {};
    this.dmParticipants    = {};

    // The user's Chat resource name  e.g. "users/123456789"
    // Resolved by looking at own membership in a space.
    this.myUserName = null;

    // Basic profile shown in the UI
    this.myProfile = null; // { name, email, picture }

    this.credentials = null;
    this._loadFromStore();
  }

  // ─── Public API ────────────────────────────────────────────────────────────

  isAuthenticated() {
    return !!(this.credentials?.access_token);
  }

  getProfile() {
    return this.myProfile;
  }

  async authenticate(clientId, clientSecret) {
    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth Client ID and Secret are required.');
    }

    this.oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);

    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent',
    });

    console.log('[Brainy] Opening Google OAuth consent screen...');
    shell.openExternal(authUrl);

    const code = await waitForOAuthCode();
    const { tokens } = await this.oauth2Client.getToken(code);
    this.oauth2Client.setCredentials(tokens);
    this.credentials = tokens;
    this._saveCredentials(tokens);

    this._initChatClient();
    await this._resolveIdentity();
    await this._refreshSpaceMetadataIfNeeded(true);

    console.log('[Brainy] ✅ Authenticated as:', this.myUserName, '/', this.myProfile?.email);
    return true;
  }

  async restoreSession(clientId, clientSecret) {
    if (!this.credentials || !clientId || !clientSecret) return false;

    this.oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
    this.oauth2Client.setCredentials(this.credentials);

    this.oauth2Client.on('tokens', (tokens) => {
      this.credentials = { ...this.credentials, ...tokens };
      this._saveCredentials(this.credentials);
    });

    this._initChatClient();
    await this._resolveIdentity();
    await this._refreshSpaceMetadataIfNeeded(true);

    console.log('[Brainy] ✅ Session restored as:', this.myUserName, '/', this.myProfile?.email);
    return true;
  }

  async listSpaces() {
    if (!this.chatClient) throw new Error('Not authenticated');

    const res    = await this.chatClient.spaces.list({ pageSize: 100 });
    const spaces = res.data.spaces || [];

    this.spaceDisplayNames = {};
    this.spaceTypes        = {};
    this.memberNames       = this.memberNames || {};
    this.dmParticipants    = this.dmParticipants || {};

    for (const s of spaces) {
      const spaceType = s.spaceType || s.type || 'SPACE';
      this.spaceTypes[s.name] = spaceType;
      this.spaceDisplayNames[s.name] = this._normalizeSpaceDisplayName(s.displayName, spaceType, s.name);
    }
    this.store.set('chat.spaceDisplayNames', this.spaceDisplayNames);
    this.store.set('chat.spaceTypes',        this.spaceTypes);

    // Cache member display names so we can show real names in notifications
    for (const s of spaces) {
      await this._cacheSpaceMemberships(s.name);
      const spaceType = this.spaceTypes[s.name];
      if (this._isDirectMessageSpace(spaceType)) {
        this.spaceDisplayNames[s.name] = this._normalizeSpaceDisplayName(s.displayName, spaceType, s.name);
      }
    }
    this.store.set('chat.memberNames', this.memberNames);
    this.store.set('chat.dmParticipants', this.dmParticipants);
    this.store.set('chat.spaceDisplayNames', this.spaceDisplayNames);

    return spaces.map((s) => ({
      name:        s.name,
      displayName: this.spaceDisplayNames[s.name],
      type:        s.spaceType   || s.type,
      monitored:   this.monitoredSpaces.includes(s.name),
    }));
  }

  setMonitoredSpaces(spaceNames) {
    const previous = new Set(this.monitoredSpaces || []);
    this.monitoredSpaces           = spaceNames;
    this.store.set('chat.monitoredSpaces', spaceNames);

    for (const spaceName of spaceNames) {
      if (!previous.has(spaceName) && !this.lastMessageTimestamps[spaceName]) {
        this.lastMessageTimestamps[spaceName] = new Date().toISOString();
      }
    }
    this.store.set('chat.lastMessageTimestamps', this.lastMessageTimestamps);

    console.log('[Brainy] Monitoring spaces:', spaceNames);
  }

  startPolling() {
    if (this.isRunning || !this.chatClient) return;
    this.isRunning = true;
    console.log('[Brainy] 🔄 Polling started');
    this._poll();
    this.pollTimer = setInterval(() => this._poll(), POLL_INTERVAL_MS);
  }

  stopPolling() {
    this.isRunning = false;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    console.log('[Brainy] Polling stopped');
  }

  signOut() {
    this.stopPolling();
    this.credentials  = null;
    this.oauth2Client = null;
    this.chatClient   = null;
    this.myUserName   = null;
    this.myProfile    = null;
    this.store.delete('chat.credentials');
    this.store.delete('chat.myUserName');  // force fresh resolution on next login
    this.store.delete('chat.myProfile');
    this.store.delete('chat.spaceTypes');
    this.store.delete('chat.memberNames');
    this.store.delete('chat.dmParticipants');
    this.store.delete('chat.lastMessageTimestamps');
    console.log('[Brainy] Signed out');
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  _initChatClient() {
    google.options({ auth: this.oauth2Client });
    this.chatClient = google.chat('v1');
  }

  /**
   * Resolve identity:
   *  1. userinfo → display name, email, photo (for the UI) + numeric account id
   *  2. Chat user resource name = "users/{numeric_id}" — same ID the userinfo
   *     endpoint returns in info.data.id. No extra API calls needed.
   */
  async _resolveIdentity() {
    try {
      const oauth2 = google.oauth2({ version: 'v2', auth: this.oauth2Client });
      const info   = await oauth2.userinfo.get();

      const numericId = info.data.id; // e.g. "112233445566778899"

      this.myProfile = {
        name:    info.data.name    || info.data.given_name || 'Unknown',
        email:   info.data.email   || '',
        picture: info.data.picture || '',
      };
      this.store.set('chat.myProfile', this.myProfile);

      if (numericId) {
        // Google Chat stores user resource names as "users/{numeric_google_account_id}"
        this.myUserName = `users/${numericId}`;
        this.store.set('chat.myUserName', this.myUserName);
        console.log('[Brainy] ✅ Profile resolved:', JSON.stringify(this.myProfile));
        console.log('[Brainy] ✅ Chat user name:', this.myUserName);
      } else {
        this.myUserName = this.store.get('chat.myUserName', null);
        console.warn('[Brainy] ⚠️ userinfo did not return numeric id, using stored:', this.myUserName);
      }
    } catch (err) {
      this.myProfile  = this.store.get('chat.myProfile',  null);
      this.myUserName = this.store.get('chat.myUserName', null);
      console.error('[Brainy] ❌ _resolveIdentity failed:', err.message);
    }
  }

  async _poll() {
    if (!this.chatClient) {
      console.log('[Brainy] Poll skipped — not authenticated');
      return;
    }

    await this._refreshSpaceMetadataIfNeeded();

    const dmSpaces = Object.entries(this.spaceTypes || {})
      .filter(([, type]) => this._isDirectMessageSpace(type))
      .map(([spaceName]) => spaceName);
    const pollSpaces = Array.from(new Set([...(this.monitoredSpaces || []), ...dmSpaces]));

    if (pollSpaces.length === 0) {
      console.log('[Brainy] Poll skipped — no spaces or DMs available');
      return;
    }
    
    // Notify frontend that polling has started
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('chat-polling', true);
    }
    
    console.log(`[Brainy] 🔄 Polling ${pollSpaces.length} space(s) including DMs. myUserName=${this.myUserName}`);
    for (const spaceName of pollSpaces) {
      try {
        await this._pollSpace(spaceName);
      } catch (err) {
        console.error(`[Brainy] Poll error for ${spaceName}:`, err.message);
      }
    }
    
    // Notify frontend that polling has ended
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      setTimeout(() => {
        if (this.mainWindow && !this.mainWindow.isDestroyed()) {
           this.mainWindow.webContents.send('chat-polling', false);
        }
      }, 1000); // keep magnifying glass visible for a moment
    }
  }

  async _pollSpace(spaceName) {
    const lastSeen = this.lastMessageTimestamps[spaceName];
    const params   = {
      parent:   spaceName,
      // On first run fetch up to 25 to ensure we get at least one message as baseline
      pageSize: lastSeen ? MAX_RESULTS : 25,
      orderBy:  'createTime DESC',
    };

    const recentCutoff = Date.now() - RECENT_MESSAGE_WINDOW_MS;
    const lastSeenMs = Date.parse(lastSeen || '');
    const filterSinceMs = Math.max(Number.isFinite(lastSeenMs) ? lastSeenMs : 0, recentCutoff);
    if (filterSinceMs > 0) {
      params.filter = `createTime > "${new Date(filterSinceMs).toISOString()}"`;
    }

    const res      = await this.chatClient.spaces.messages.list(params);
    const messages = this._sortMessagesByCreateTime(res.data.messages || []);

    console.log(`[Brainy] Space ${spaceName}: lastSeen=${lastSeen || 'none'}, fetched ${messages.length} msg(s)`);

    if (messages.length === 0) return;

    // ── First run: set baseline timestamp to the newest fetched message, fire ZERO notifications ──
    if (!lastSeen) {
      const anchor = messages[messages.length - 1];
      if (anchor?.createTime) {
        this.lastMessageTimestamps[spaceName] = anchor.createTime;
        this.store.set('chat.lastMessageTimestamps', this.lastMessageTimestamps);
        console.log(`[Brainy] Baseline set for ${spaceName}: ${anchor.createTime}`);
      }
      return;
    }

    // ── Subsequent runs: only truly new messages ─────────────────────────────
    const newestFetched = messages[messages.length - 1];
    if (newestFetched?.createTime && newestFetched.createTime > lastSeen) {
      this.lastMessageTimestamps[spaceName] = newestFetched.createTime;
      this.store.set('chat.lastMessageTimestamps', this.lastMessageTimestamps);
    }

    const newMessages = messages.filter((m) => (
      m.createTime > lastSeen &&
      this._messageTimeMs(m) >= recentCutoff
    ));
    console.log(`[Brainy] Space ${spaceName}: ${newMessages.length} genuinely new message(s)`);

    if (newMessages.length === 0) return;

    for (const msg of newMessages) {
      const notification = await this._classify(msg, spaceName);
      if (notification) this._emit(notification);
    }
  }

  /**
   * Classify a message — only fire if it's a DM or a direct mention of THIS user.
   */
  async _classify(msg, spaceName) {
    this._learnNamesFromAnnotations(msg);
    const text   = msg.text || msg.formattedText || '';
    const senderResourceName = msg.sender?.name || '';
    const spaceType = this.spaceTypes?.[spaceName] || this.store.get(`chat.spaceTypes.${spaceName}`, 'SPACE');
    const isDM      = this._isDirectMessageSpace(spaceType);

    if (senderResourceName && senderResourceName === this.myUserName) {
      console.log(`[Brainy] classify | skipping own message in ${spaceName}`);
      return null;
    }
    
    // Attempt to resolve sender name
    let sender = this._cleanDisplayName(msg.sender?.displayName);

    if (!sender && isDM) {
      sender = this._resolveDmSender(spaceName, senderResourceName);
    }

    if (!sender && isDM) {
      await this._cacheSpaceMemberships(spaceName);
      sender = this._resolveDmSender(spaceName, senderResourceName);
    }
    
    if (!sender && senderResourceName) {
      // Check cache first
      const cachedName = this._cleanDisplayName(this.memberNames?.[senderResourceName]);
      if (cachedName) {
        sender = cachedName;
      } else {
        // Fall back to People API if name is missing (common in Workspace user auth)
        sender = this._cleanDisplayName(await this._resolveNameViaPeopleApi(senderResourceName));
      }
    }
    
    // spaceType is NOT included in the message object — look it up from our cached map

    // Log EVERYTHING so we can debug annotation issues
    console.log(
      `[Brainy] classify | space=${spaceName} | spaceType="${spaceType}" | isDM=${isDM}` +
      ` | sender="${sender}" | myUserName="${this.myUserName}"`
    );
    console.log(`[Brainy] classify | text="${text.slice(0, 100)}"`);
    console.log(`[Brainy] classify | annotations=${JSON.stringify(msg.annotations || [])}`);

    let isMentionedMe = false;

    if (!isDM) {
      const annotations = msg.annotations || [];

      if (this.myUserName) {
        // Confirmed from real API data: annotations[].userMention.user.name === "users/{id}"
        isMentionedMe = annotations.some(
          (a) =>
            a.type === 'USER_MENTION' &&
            a.userMention?.user?.name === this.myUserName
        );
        console.log(`[Brainy] classify | precise mention check: ${isMentionedMe}`);
      } else {
        // Fallback: any USER_MENTION + our first name appears in text
        const hasAnyMention = annotations.some((a) => a.type === 'USER_MENTION');
        const firstName     = (this.myProfile?.name || '').split(' ')[0].toLowerCase();
        isMentionedMe = hasAnyMention && !!firstName && text.toLowerCase().includes(firstName);
        console.log(`[Brainy] classify | fallback mention check (firstName="${firstName}"): ${isMentionedMe}`);
      }
    }

    console.log(`[Brainy] classify | RESULT: isDM=${isDM}, isMentionedMe=${isMentionedMe} → ${isDM || isMentionedMe ? 'NOTIFY' : 'skip'}`);

    if (!isDM && !isMentionedMe) return null;

    const textLower = text.toLowerCase();
    const isUrgent  = URGENCY_KEYWORDS.some((kw) => textLower.includes(kw));
    const priority  = isUrgent ? 'HIGH' : 'NORMAL';

    let summary     = this._summarize(text);
    let actionItems = [];

    if (this.aiService?.hasApiKey()) {
      try {
        const ai = await this.aiService.processMessage(text, sender || 'the sender');
        if (ai) {
          summary     = ai.summary     || summary;
          actionItems = ai.actionItems || [];
          // Only adopt AI priority if it's not downgrading a HIGH we already know
          if (priority !== 'HIGH') {
            // (use AI priority for NORMAL cases)
          }
        }
      } catch (err) {
        console.warn('[Brainy] AI failed:', err.message);
      }
    }

    const displayName = this._normalizeSpaceDisplayName(this.spaceDisplayNames[spaceName], spaceType, spaceName);

    // DM payloads sometimes hide sender display names.
    // If that happens, infer the name from DM space display text.
    if (isDM && !sender) {
      sender =
        this._resolveDmSender(spaceName, senderResourceName) ||
        this._resolveDmSenderFromSpaceLabel(displayName) ||
        this._resolveDmSenderFromSpaceLabel(this.spaceDisplayNames?.[spaceName]) ||
        this._fallbackSenderFromResourceName(senderResourceName);
    }
    const notificationSpace = isDM ? (sender ? 'Direct message' : displayName) : displayName;

    return {
      id:          msg.name,
      title:       isDM
        ? `💬 ${sender ? `DM from ${sender}` : 'New direct message'}`
        : `🔔 ${sender ? `${sender} mentioned you in ${displayName}` : `New mention in ${displayName}`}`,
      message:     summary,
      source:      'Google Chat',
      priority,
      actionItems,
      sender:      sender || '',
      space:       notificationSpace,
      spaceName,
      raw:         { sender: sender || '', spaceName, spaceDisplayName: notificationSpace, text },
      timestamp:   msg.createTime,
    };
  }

  _resolveDmSender(spaceName, senderResourceName = '') {
    const senderFromResource = this._cleanDisplayName(this.memberNames?.[senderResourceName]);
    if (senderFromResource) return senderFromResource;

    const participant = this.dmParticipants?.[spaceName];
    const participantName = this._cleanDisplayName(participant?.displayName);
    if (participantName && (!senderResourceName || participant?.name === senderResourceName)) {
      return participantName;
    }

    const candidates = Array.isArray(participant?.candidates) ? participant.candidates : [];
    const matchingCandidate = candidates.find((candidate) => candidate.name === senderResourceName);
    const matchingName = this._cleanDisplayName(matchingCandidate?.displayName);
    if (matchingName) return matchingName;

    const nonSelfCandidate = candidates.find((candidate) => !this._isSelfMember(candidate));
    const nonSelfName = this._cleanDisplayName(nonSelfCandidate?.displayName);
    if (nonSelfName) return nonSelfName;

    return this._resolveDmSenderFromSpaceLabel(this.spaceDisplayNames?.[spaceName]);
  }

  _deriveDmSenderFromSpaceName(displayName) {
    const text = String(displayName || '').trim();
    if (!text) return '';

    const patterns = [
      /^Direct message with\s+(.+)$/i,
      /^DM with\s+(.+)$/i,
      /^Chat with\s+(.+)$/i,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        return match[1].trim();
      }
    }

    return '';
  }

  _resolveDmSenderFromSpaceLabel(displayName) {
    const derived = this._cleanDisplayName(this._deriveDmSenderFromSpaceName(displayName));
    if (derived) return derived;

    const text = this._cleanDisplayName(displayName);
    if (!text) return '';

    const normalized = text.toLowerCase();
    if (
      normalized === 'direct message' ||
      normalized === 'dm' ||
      normalized === 'chat'
    ) {
      return '';
    }

    return text;
  }

  _fallbackSenderFromResourceName(resourceName) {
    const value = String(resourceName || '').trim();
    if (!value) return '';
    const userMatch = value.match(/^users\/(.+)$/i);
    if (!userMatch || !userMatch[1]) return '';
    const token = userMatch[1].trim();
    if (!token) return '';
    return `User ${token}`;
  }

  _summarize(text) {
    const clean = text
      .replace(/<users\/[^>]+>/g, '@user')
      .replace(/<[^>]+>/g, '')
      .trim();
    return clean.length <= 120 ? clean : clean.slice(0, 117) + '…';
  }

  _learnNamesFromAnnotations(msg) {
    if (!msg.annotations || !msg.text) return;
    for (const a of msg.annotations) {
      if (a.type === 'USER_MENTION' && a.userMention?.user?.name) {
        const userId = a.userMention.user.name;
        // The text contains exactly "@Name" at the given startIndex
        const mentionText = msg.text.substring(a.startIndex, a.startIndex + a.length);
        if (mentionText.startsWith('@')) {
          const extractedName = mentionText.substring(1).trim();
          if (extractedName && extractedName.toLowerCase() !== 'all') {
            this.memberNames = this.memberNames || {};
            this.memberNames[userId] = extractedName;
            this.store.set('chat.memberNames', this.memberNames);
          }
        }
      }
    }
  }

  _emit(notification) {
    const settings = this.store.get('settings', {
      focusMode:            false,
      notificationsEnabled: true,
    });

    if (!settings.notificationsEnabled) {
      console.log(`[Brainy] 🔇 Muted — ${notification.title}`);
      return;
    }

    if (settings.focusMode && notification.priority !== 'HIGH') {
      console.log(`[Brainy] 🎯 Focus Mode — suppressed: ${notification.title}`);
      return;
    }

    console.log(`[Brainy] 📬 ${notification.priority} — ${notification.title}`);
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('notify', notification);
    }
  }

  _loadFromStore() {
    this.credentials           = this.store.get('chat.credentials',           null);
    this.monitoredSpaces       = this.store.get('chat.monitoredSpaces',       []);
    this.spaceDisplayNames     = this.store.get('chat.spaceDisplayNames',     {});
    this.spaceTypes            = this.store.get('chat.spaceTypes',            {});
    this.memberNames           = this.store.get('chat.memberNames',           {});
    this.dmParticipants        = this.store.get('chat.dmParticipants',        {});
    this.lastMessageTimestamps = this.store.get('chat.lastMessageTimestamps', {});
    this.myUserName            = this.store.get('chat.myUserName',            null);
    this.myProfile             = this.store.get('chat.myProfile',             null);
  }

  _saveCredentials(tokens) {
    this.store.set('chat.credentials', tokens);
  }

  async _refreshSpaceMetadataIfNeeded(force = false) {
    const hasTypes = this.spaceTypes && Object.keys(this.spaceTypes).length > 0;
    const dmSpaces = Object.entries(this.spaceTypes || {})
      .filter(([, type]) => this._isDirectMessageSpace(type))
      .map(([spaceName]) => spaceName);
    const hasDmParticipantCache = dmSpaces.every((spaceName) => !!this.dmParticipants?.[spaceName]);
    if (!force && hasTypes && (dmSpaces.length === 0 || hasDmParticipantCache)) return;

    try {
      await this.listSpaces();
    } catch (err) {
      console.warn('[Brainy] Could not refresh space metadata before polling:', err.message);
    }
  }

  async _resolveNameViaPeopleApi(resourceName) {
    // resourceName is like "users/123456"
    const numericId = resourceName.replace('users/', '');
    if (!numericId || numericId === resourceName) return null;

    try {
      const people = google.people({ version: 'v1', auth: this.oauth2Client });
      const res = await people.people.get({
        resourceName: `people/${numericId}`,
        personFields: 'names',
      });
      
      const names = res.data.names || [];
      if (names.length > 0) {
        const displayName = names[0].displayName;
        // Cache it immediately
        this.memberNames = this.memberNames || {};
        this.memberNames[resourceName] = displayName;
        this.store.set('chat.memberNames', this.memberNames);
        return displayName;
      }
    } catch (err) {
      console.warn(`[Brainy] Could not resolve ${resourceName} via People API (API might not be enabled in Cloud Console):`, err.message);
    }
    return null;
  }

  _sortMessagesByCreateTime(messages) {
    return messages
      .filter((m) => m?.createTime)
      .sort((a, b) => this._messageTimeMs(a) - this._messageTimeMs(b));
  }

  _messageTimeMs(msg) {
    const value = Date.parse(msg?.createTime || '');
    return Number.isFinite(value) ? value : 0;
  }

  _isDirectMessageSpace(spaceType) {
    return spaceType === 'DIRECT_MESSAGE' || spaceType === 'DM';
  }

  _isUnknownDisplayName(value) {
    const name = String(value || '').trim().toLowerCase();
    return !name || name === '(unnamed)' || name === 'unnamed' || name === 'unknown' || name === 'someone';
  }

  _cleanDisplayName(value) {
    const name = String(value || '').trim();
    return this._isUnknownDisplayName(name) ? '' : name;
  }

  _normalizeSpaceDisplayName(displayName, spaceType, spaceName) {
    const clean = this._cleanDisplayName(displayName);
    if (clean) return clean;

    if (this._isDirectMessageSpace(spaceType)) {
      const participantName = this._getDmParticipantName(spaceName);
      return participantName ? `DM with ${participantName}` : 'Direct message';
    }

    return spaceName;
  }

  _getDmParticipantName(spaceName) {
    return this._resolveDmSender(spaceName);
  }

  async _cacheSpaceMemberships(spaceName) {
    try {
      const memRes = await this.chatClient.spaces.members.list({ parent: spaceName, pageSize: 100 });
      const members = memRes.data.memberships || [];
      const isDM = this._isDirectMessageSpace(this.spaceTypes?.[spaceName]);
      const dmCandidates = [];

      for (const m of members) {
        const memberName = m.member?.name;
        const displayName = this._cleanDisplayName(
          m.member?.displayName ||
          m.member?.formattedName ||
          m.member?.email ||
          m.member?.domainId ||
          m.displayName
        );
        if (!memberName) continue;

        if (displayName) {
          this.memberNames[memberName] = displayName;
        }

        if (isDM) {
          dmCandidates.push({
            name: memberName,
            displayName,
          });
        }
      }

      if (isDM && dmCandidates.length > 0) {
        const participant = dmCandidates.find((candidate) => !this._isSelfMember(candidate)) || dmCandidates[0];
        this.dmParticipants[spaceName] = {
          name: participant.name,
          displayName: participant.displayName,
          candidates: dmCandidates,
        };
        if (!this.myUserName) {
          const selfCandidate = dmCandidates.find((candidate) => this._isSelfMember(candidate));
          if (selfCandidate?.name) {
            this.myUserName = selfCandidate.name;
            this.store.set('chat.myUserName', this.myUserName);
          }
        }
      }
    } catch (err) {
      // Some spaces may restrict membership lookup; polling can still continue.
      console.warn(`[Brainy] Could not cache memberships for ${spaceName}:`, err.message);
    }
  }

  _isSelfMember(member) {
    if (!member) return false;
    if (member.name && this.myUserName && member.name === this.myUserName) return true;

    const memberName = this._cleanDisplayName(member.displayName).toLowerCase();
    const profileName = this._cleanDisplayName(this.myProfile?.name).toLowerCase();
    const profileEmail = this._cleanDisplayName(this.myProfile?.email).toLowerCase();
    return !!memberName && (memberName === profileName || memberName === profileEmail);
  }
}

module.exports = { GoogleChatService };
