const MindCareAuth = {
  usersKey: 'mindcare_local_users',
  sessionKey: 'mindcare_local_session',
  auditKey: 'mindcare_admin_audit',
  currentUser: null,
  mode: 'login',
  accountType: 'user',

  getUsers() {
    try {
      const users = JSON.parse(localStorage.getItem(this.usersKey) || '[]');
      return Array.isArray(users) ? users : [];
    } catch {
      throw new Error('Saved account information could not be read.');
    }
  },

  getAuditEvents() {
    try {
      const events = JSON.parse(localStorage.getItem(this.auditKey) || '[]');
      return Array.isArray(events) ? events : [];
    } catch {
      throw new Error('Admin audit history could not be read.');
    }
  },

  recordAuditEvent(user, type, details = {}) {
    const events = this.getAuditEvents();
    events.unshift({
      id: this.createId(),
      userId: user.id,
      email: user.email,
      type,
      ...details,
      timestamp: new Date().toISOString()
    });
    localStorage.setItem(this.auditKey, JSON.stringify(events));
  },

  normalizeUsers(users) {
    let changed = false;
    users.forEach(user => {
      if (user.role !== 'admin' && user.role !== 'user') {
        user.role = 'user';
        changed = true;
      }
    });
    if (changed) localStorage.setItem(this.usersKey, JSON.stringify(users));
    return users;
  },

  async hashPassword(password, salt) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('Secure password hashing is unavailable in this browser. Open the site in a modern browser over localhost.');
    }
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits({
      name: 'PBKDF2',
      salt,
      iterations: 210000,
      hash: 'SHA-256'
    }, key, 256);
    return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
  },

  createSalt() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  },

  saltBytes(salt) {
    return new Uint8Array(salt.match(/.{2}/g).map(value => parseInt(value, 16)));
  },

  createId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  },

  async register(email, password) {
    const users = this.getUsers();
    if (users.some(user => user.email === email)) {
      throw new Error('An account with this email already exists. Sign in instead.');
    }

    const salt = this.createSalt();
    const now = new Date().toISOString();
    const user = {
      id: this.createId(),
      email,
      salt,
      passwordHash: await this.hashPassword(password, this.saltBytes(salt)),
      role: this.accountType,
      createdAt: now,
      lastLoginAt: now
    };

    if (user.role === 'admin' && users.some(existingUser => existingUser.role === 'admin')) {
      throw new Error('An admin account already exists. Use Admin account sign-in.');
    }

    if (window.indexedDB) await MindCareDB.delete('mindcare-state');
    users.push(user);
    localStorage.setItem(this.usersKey, JSON.stringify(users));
    localStorage.setItem(this.sessionKey, user.id);
    this.currentUser = user;
    this.recordAuditEvent(user, 'account_created');
    this.clearLegacyBrowserData();
    await openAuthenticatedApp();
  },

  clearLegacyBrowserData() {
    ['mc_moods', 'mc_journals', 'mc_selfcare', 'mc_chat', 'mc_chat_conversations', 'mindcare_legacy_owner', 'mindcare_legacy_claimed']
      .forEach(key => localStorage.removeItem(key));
  },

  async login(email, password) {
    const users = this.normalizeUsers(this.getUsers());
    const user = users.find(item => item.email === email);
    if (!user) throw new Error('Email or password is incorrect.');

    const enteredHash = await this.hashPassword(password, this.saltBytes(user.salt));
    if (enteredHash !== user.passwordHash) {
      throw new Error('Email or password is incorrect.');
    }
    if (user.role !== this.accountType) {
      throw new Error(`This is a ${user.role} account. Choose ${user.role === 'admin' ? 'Admin' : 'User'} account sign-in.`);
    }

    user.lastLoginAt = new Date().toISOString();
    localStorage.setItem(this.usersKey, JSON.stringify(users));
    this.currentUser = user;
    this.recordAuditEvent(user, 'sign_in');
    localStorage.setItem(this.sessionKey, user.id);
    await openAuthenticatedApp();
  },

  async initialize() {
    const users = this.normalizeUsers(this.getUsers());
    const sessionId = localStorage.getItem(this.sessionKey);
    const user = sessionId ? users.find(item => item.id === sessionId) : null;
    if (!user) {
      this.render();
      return;
    }

    this.currentUser = user;
    await openAuthenticatedApp();
  },

  logout() {
    if (this.currentUser) this.recordAuditEvent(this.currentUser, 'sign_out');
    localStorage.removeItem(this.sessionKey);
    this.currentUser = null;
    this.mode = 'login';
    this.accountType = 'user';
    document.getElementById('app-container').hidden = true;
    this.render();
  },

  render(message) {
    const screen = document.getElementById('auth-screen');
    const adminExists = this.getUsers().some(user => user.role === 'admin');
    const adminSetup = this.accountType === 'admin' && !adminExists;
    const registering = this.mode === 'register' || adminSetup;
    const accountLabel = this.accountType === 'admin' ? 'admin' : 'user';
    screen.hidden = false;
    screen.innerHTML = `
      <div class="auth-card">
        <div class="auth-brand"><span>🌿</span><span>MindCare</span></div>
        <div class="auth-account-tabs" role="group" aria-label="Account type">
          <button type="button" class="auth-account-tab ${this.accountType === 'user' ? 'selected' : ''}" data-account-type="user" aria-pressed="${this.accountType === 'user'}">User account</button>
          <button type="button" class="auth-account-tab ${this.accountType === 'admin' ? 'selected' : ''}" data-account-type="admin" aria-pressed="${this.accountType === 'admin'}">Admin account</button>
        </div>
        <h1>${adminSetup ? 'Create the admin account' : registering ? 'Create your account' : accountLabel === 'admin' ? 'Admin sign in' : 'Sign in'}</h1>
        <p class="auth-intro">${adminSetup ? 'Create a separate admin login. Admin accounts and regular user accounts sign in separately.' : registering ? 'Create a regular user account with a fresh, empty wellness history.' : `Sign in to your separate ${accountLabel} account.`}</p>
        <p class="auth-notice">User and Admin accounts have separate sign-in modes. This local demo is not secure server authentication. Admins can view system activity logs, but not mood, journal, or chat contents in the admin panel.</p>
        <div id="auth-message" class="auth-message" role="alert" ${message ? '' : 'hidden'}>${message ? escapeHtml(message) : ''}</div>
        <form id="auth-form">
          <label for="auth-email">Email</label>
          <input id="auth-email" type="email" autocomplete="email" required maxlength="254" />
          <label for="auth-password">Password</label>
          <input id="auth-password" type="password" autocomplete="${registering ? 'new-password' : 'current-password'}" required minlength="8" />
          <div id="confirm-password-field" ${registering ? '' : 'hidden'}>
            <label for="auth-confirm-password">Confirm password</label>
            <input id="auth-confirm-password" type="password" autocomplete="new-password" ${registering ? 'required' : ''} />
          </div>
          <button type="submit" class="btn-primary auth-submit" id="auth-submit">${registering ? 'Create account' : 'Sign in'}</button>
        </form>
        ${this.accountType === 'user' ? `
          <p class="auth-switch-prompt">${registering ? 'Already have an account?' : 'New to MindCare?'}</p>
          <button type="button" class="auth-switch" id="auth-switch">${registering ? 'Sign in' : 'Create an account'}</button>
        ` : ''}
      </div>
    `;

    screen.querySelectorAll('[data-account-type]').forEach(button => {
      button.addEventListener('click', () => {
        this.accountType = button.dataset.accountType;
        this.mode = this.accountType === 'admin' && !this.getUsers().some(user => user.role === 'admin')
          ? 'register'
          : 'login';
        this.render();
      });
    });
    const switchButton = screen.querySelector('#auth-switch');
    if (switchButton) {
      switchButton.addEventListener('click', () => {
        this.mode = registering ? 'login' : 'register';
        this.render();
      });
    }
    screen.querySelector('#auth-form').addEventListener('submit', event => this.handleSubmit(event));
  },

  async handleSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('auth-email').value.trim().toLowerCase();
    const password = document.getElementById('auth-password').value;
    const confirmPassword = document.getElementById('auth-confirm-password').value;
    const submit = document.getElementById('auth-submit');
    const message = document.getElementById('auth-message');

    if (this.mode === 'register' && password.length < 8) {
      message.textContent = 'Use a password with at least 8 characters.';
      message.hidden = false;
      return;
    }
    if (this.mode === 'register' && password !== confirmPassword) {
      message.textContent = 'The passwords do not match.';
      message.hidden = false;
      return;
    }

    submit.disabled = true;
    submit.textContent = this.mode === 'register' ? 'Creating account…' : 'Signing in…';
    message.hidden = true;
    try {
      if (this.mode === 'register') await this.register(email, password);
      else await this.login(email, password);
    } catch (error) {
      message.textContent = error.message || 'Unable to continue. Please try again.';
      message.hidden = false;
      submit.disabled = false;
      submit.textContent = this.mode === 'register' ? 'Create account' : 'Sign in';
    }
  }
};
