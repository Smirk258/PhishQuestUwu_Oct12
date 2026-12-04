/**
 * File: js/auth.js
 * Feature: User Authentication, Session Bootstrap, Input Validation & Password Recovery
 * Purpose: Handles login, registration, logout confirmation, password visibility
 *          toggles, real-time input filtering, session routing after sign-in, and the
 *          two-step forgot-password flow (via PHP endpoints + Google Apps Script).
 */
// Authentication Module for PhishQuest
// Works with login.php, register.php, save-progress.php and logout.php when USE_SERVER is true (see app.js).

/**
 * Hydrate AppState for the signed-in user and route them to Pre-Brief/Pre-Assessment,
 * Tutorial, or the Mission Hub depending on onboarding completion.
 */
// Sets up the game state for a logged-in user (same for server accounts and local accounts)
function startSession(user) {
  const A = window.AppState;
  A.currentUser = user;
  A.score = user.score || 0;
  A.missionProgress = normalizeProgress(user.missionProgress);
  A.preAssessmentScore = user.preAssessmentScore || 0;
  A.postAssessmentScore = user.postAssessmentScore || 0;
  A.currentUser.preAssessmentCompleted = !!user.preAssessmentCompleted;
  A.currentUser.postAssessmentCompleted = !!user.postAssessmentCompleted;
  A.streak = 0;

  // Calculate unique scenarios completed from mission progress
  let uniqueScenariosCompleted = 0;
  for (let i = 1; i <= MISSION_COUNT; i++) {
    uniqueScenariosCompleted += A.missionProgress[i].scenarios.length;
  }
  A.scenariosCompleted = uniqueScenariosCompleted;

  if (typeof updateAgentInfo === 'function') updateAgentInfo();
  if (typeof initRankSeen === 'function') initRankSeen();   // remember the current rank so only new ranks pop up

  // Where to send the player:
  //   not assessed yet        -> briefing (why the pre-assessment) -> pre-assessment -> tutorial -> hub
  //   assessed, no tutorial   -> tutorial -> hub
  //   otherwise               -> hub
  if (user.preAssessmentCompleted) {
    if (window.Tutorial && Tutorial.pending()) Tutorial.open();
    else showScreen('mission-hub');
  } else if (window.PreBrief) {
    PreBrief.show();
  } else {
    showScreen('pre-assessment');
    if (typeof initializePreAssessment === 'function') initializePreAssessment();
  }
}

/** Disable or re-enable the primary submit button inside an auth form during async requests. */
function setBusy(formId, busy) {
  const btn = document.querySelector('#' + formId + ' .auth-btn');
  if (btn) btn.disabled = busy;
}

// Authentication Functions

// Login errors: a wrong Student ID shows under the Student ID field, a wrong password under the password field.
// Anything else (server down, etc.) uses the general red message under the button.
/** Clear all login field-level and form-level error indicators and messages. */
function clearLoginErrors() {
  ['login-error', 'login-username-error', 'login-password-error'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  document.querySelectorAll('#login-form .auth-input-row.has-error').forEach(r => r.classList.remove('has-error'));
  ['login-username', 'login-password'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.removeAttribute('aria-invalid');
  });
}

/** Display an inline validation error under a specific login field (`username` or `password`). */
function setLoginFieldError(field, message) {
  const input = document.getElementById('login-' + field);
  const err = document.getElementById('login-' + field + '-error');
  if (!input || !err) { document.getElementById('login-error').textContent = message; return; }
  err.textContent = message;
  input.closest('.auth-input-row').classList.add('has-error');
  input.setAttribute('aria-invalid', 'true');
}

// The red message goes away as soon as the player starts fixing that field
/** Attach input listeners to clear field-level login errors as soon as the user edits the field. */
function initLoginErrorClearing() {
  [['login-username', 'login-username-error'], ['login-password', 'login-password-error']].forEach(([inputId, errId]) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('input', () => {
      document.getElementById(errId).textContent = '';
      input.closest('.auth-input-row').classList.remove('has-error');
      input.removeAttribute('aria-invalid');
    });
  });
}

/** Validate and submit login credentials against `login.php` (or LocalStorage fallback). */
async function handleLogin() {
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errorElement = document.getElementById('login-error');
  clearLoginErrors();
  const noticeElement = document.getElementById('login-notice');
  if (noticeElement) noticeElement.textContent = '';

  if (!username || !password) {
    if (!username) setLoginFieldError('username', 'Enter your Student ID.');
    if (!password) setLoginFieldError('password', 'Enter your password.');
    document.getElementById(!username ? 'login-username' : 'login-password').focus();
    return;
  }

  if (USE_SERVER) {
    setBusy('login-form', true);
    try {
      const result = await apiPost('login.php', { username, password });
      if (result.ok && result.data && result.data.success) {
        startSession(result.data.user);
      } else {
        const field = result.data && result.data.field;
        const message = serverProblemMessage(result, 'login.php');
        if (field === 'username' || field === 'password') setLoginFieldError(field, message);
        else errorElement.textContent = message;
      }
    } catch (e) {
      errorElement.textContent = serverDownMessage();
    }
    setBusy('login-form', false);
    return;
  }

  // Local (LocalStorage) accounts
  const account = window.AppState.users.find(u => u.username === username);
  if (!account) setLoginFieldError('username', 'No account found with this Student ID.');
  else if (account.password !== password) setLoginFieldError('password', 'Wrong password. Please try again.');
  else startSession(account);
}

/** Validate registration fields and create a new agent account via `register.php` (or LocalStorage). */
async function handleRegister() {
  const firstname = document.getElementById('register-firstname').value.trim();
  const lastname = document.getElementById('register-lastname').value.trim();
  const username = document.getElementById('register-username').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  const confirm = document.getElementById('register-confirm').value;
  const errorElement = document.getElementById('register-error');
  errorElement.textContent = '';

  if (!firstname || !lastname || !username || !email || !password || !confirm) {
    errorElement.textContent = 'Please fill in all fields';
    return;
  }

  if (!NAME_PATTERN.test(firstname) || !NAME_PATTERN.test(lastname)) {
    errorElement.textContent = 'Names can only contain letters (no numbers)';
    return;
  }

  if (!/^\d+$/.test(username)) {
    errorElement.textContent = 'Student ID must contain numbers only';
    return;
  }

  if (!email.toLowerCase().endsWith('@gmail.com')) {
    errorElement.textContent = 'Please use a Gmail address to sign in';
    return;
  }

  if (password.length < 8) {
    errorElement.textContent = 'Password must be at least 8 characters';
    return;
  }

  if (password !== confirm) {
    errorElement.textContent = 'Passwords do not match';
    return;
  }

  if (USE_SERVER) {
    setBusy('register-form', true);
    try {
      const result = await apiPost('register.php', { firstname, lastname, username, email, password });
      if (result.ok && result.data && result.data.success) {
        startSession(result.data.user);
      } else {
        errorElement.textContent = serverProblemMessage(result, 'register.php');
      }
    } catch (e) {
      errorElement.textContent = serverDownMessage();
    }
    setBusy('register-form', false);
    return;
  }

  // Local (LocalStorage) accounts
  if (window.AppState.users.find(u => u.username === username)) {
    errorElement.textContent = 'Username already exists';
    return;
  }

  const newUser = {
    firstname, lastname, username, email, password,
    score: 0,
    scenariosCompleted: 0,
    missionProgress: normalizeProgress({}),
    preAssessmentScore: 0,
    postAssessmentScore: 0,
    preAssessmentCompleted: false,
    postAssessmentCompleted: false,
    agentNumber: Math.floor(Math.random() * 90000) + 10000
  };

  window.AppState.users.push(newUser);
  localStorage.setItem('phishquest_users', JSON.stringify(window.AppState.users));
  startSession(newUser);
}

/** Save progress, clear server/client session state, reset all auth inputs, and return to Login. */
function handleLogout() {
  if (typeof saveUserProgress === 'function') {
    saveUserProgress();
  }
  if (USE_SERVER) {
    serverLogout();
  }

  window.AppState.currentUser = null;
  window.AppState.score = 0;
  window.AppState.scenariosCompleted = 0;
  window.AppState.currentMission = null;
  window.AppState.currentScenario = 0;

  // Reset forms
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('register-firstname').value = '';
  document.getElementById('register-lastname').value = '';
  document.getElementById('register-username').value = '';
  document.getElementById('register-email').value = '';
  document.getElementById('register-password').value = '';
  document.getElementById('register-confirm').value = '';
  clearLoginErrors();
  document.getElementById('register-error').textContent = '';
  resetPasswordToggles();

  // Always come back to the Login tab
  const loginTab = document.querySelector('.auth-tab[data-tab="login"]');
  if (loginTab) loginTab.click();

  if (typeof showScreen === 'function') {
    showScreen('login');
  }
}

// Initialize Auth Tab Switching
/** Wire click handlers on Login/Register tabs to swap active panels and clear error messages. */
function initAuthTabs() {
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));

      tab.classList.add('active');
      const tabName = tab.dataset.tab;
      document.getElementById(tabName + '-form').classList.add('active');

      // Clear errors
      clearLoginErrors();
      document.getElementById('register-error').textContent = '';
    });
  });
}

// ---------- Logout confirmation ----------
/** Open the logout confirmation modal dialog (or log out immediately if modal is absent). */
function confirmLogout() {
  const box = document.getElementById('logout-confirm');
  if (box) box.classList.add('open');
  else handleLogout();
}

/** Close the logout confirmation modal dialog without logging out. */
function closeLogoutConfirm() {
  const box = document.getElementById('logout-confirm');
  if (box) box.classList.remove('open');
}

/** Confirm logout from the modal dialog and trigger handleLogout(). */
function confirmLogoutYes() {
  closeLogoutConfirm();
  handleLogout();
}

// ---------- Show / hide password (eye button) ----------
/** Toggle a password input between masked and plain text and swap the eye SVG icon. */
function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  const use = btn.querySelector('use');
  // eye = password is visible, crossed-out eye = password is hidden
  if (use) use.setAttribute('href', show ? '#i-eye' : '#i-eye-off');
}

/** Reset all password visibility buttons back to masked state (used on logout/tab reset). */
function resetPasswordToggles() {
  document.querySelectorAll('.pw-toggle').forEach(btn => {
    const input = btn.parentElement.querySelector('input');
    if (input) input.type = 'password';
    btn.setAttribute('aria-label', 'Show password');
    const use = btn.querySelector('use');
    if (use) use.setAttribute('href', '#i-eye-off');
  });
}

// ---------- Registration input rules ----------
// Names: letters only (plus space, hyphen, apostrophe, period). Student ID: digits only.
const NAME_PATTERN = /^[\p{L}][\p{L}\s'.-]*$/u;

/** Strip disallowed characters from an input in real time and reveal its helper hint if needed. */
function filterInput(id, badChars) {
  const el = document.getElementById(id);
  if (!el) return;
  const hint = document.getElementById(id + '-hint');
  el.addEventListener('input', () => {
    const cleaned = el.value.replace(badChars, '');
    const rejected = cleaned !== el.value;
    el.value = cleaned;
    // The hint stays hidden unless a wrong character was just typed
    if (hint) hint.hidden = !rejected;
  });
}

/** Attach live input filters, Escape-to-close modal listener, and Enter-to-submit keyboard shortcuts. */
function initRegisterInputRules() {
  filterInput('register-firstname', /[^\p{L}\s'.-]/gu);
  filterInput('register-lastname', /[^\p{L}\s'.-]/gu);
  filterInput('register-username', /\D/g);
  filterInput('login-username', /\D/g);
  filterInput('forgot-code', /\D/g);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLogoutConfirm();
  });

  // Enter in any sign-in / register / password-recovery field presses that form's main button
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const input = e.target;
    if (!input.matches || !input.matches('.auth-input-row input')) return;
    const scope = input.closest('#forgot-step-1, #forgot-step-2') || input.closest('.auth-form');
    const btn = scope && scope.querySelector('.auth-btn-primary');
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  });
  const overlay = document.getElementById('logout-confirm');
  if (overlay) overlay.addEventListener('click', (e) => { if (e.target === overlay) closeLogoutConfirm(); });
}


// ---------- Forgot password ----------
let forgotEmail = '';

/** Switch the auth card to Step 1 of the password-recovery flow. */
function showForgot() {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
  const tabs = document.querySelector('.auth-tabs');
  if (tabs) tabs.style.display = 'none';
  document.getElementById('forgot-form').classList.add('active');
  document.getElementById('forgot-step-1').hidden = false;
  document.getElementById('forgot-step-2').hidden = true;
  document.getElementById('forgot-error').textContent = '';
  document.getElementById('forgot-email').focus();
}

/** Return from password recovery back to the Login tab and optionally display a status notice. */
function backToLogin(message) {
  const tabs = document.querySelector('.auth-tabs');
  if (tabs) tabs.style.display = '';
  ['forgot-email', 'forgot-code', 'forgot-password', 'forgot-confirm'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  document.getElementById('forgot-error').textContent = '';
  forgotEmail = '';
  resetPasswordToggles();
  const loginTab = document.querySelector('.auth-tab[data-tab="login"]');
  if (loginTab) loginTab.click();
  const notice = document.getElementById('login-notice');
  if (notice) notice.textContent = (typeof message === 'string') ? message : '';
}

/** Send a JSON POST request to the external Google Apps Script mail web app (`window.MAIL_SCRIPT_URL`). */
async function callMailScript(payload) {
  const url = window.MAIL_SCRIPT_URL;
  if (!url || url.indexOf('https://script.google.com/') !== 0) {
    throw new Error('MAIL_SCRIPT_URL is not set in index.html');
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

/** Request a signed reset ticket from `forgot-password.php` and trigger the 6-digit email code. */
async function handleForgotRequest(isResend) {
  const errorElement = document.getElementById('forgot-error');
  errorElement.textContent = '';

  const email = (isResend === true ? forgotEmail : document.getElementById('forgot-email').value.trim()).toLowerCase();
  if (!email) {
    errorElement.textContent = 'Please enter your email';
    return;
  }
  if (!/^[^\s@]+@gmail\.com$/.test(email)) {
    errorElement.textContent = 'Please use the Gmail address you registered with';
    return;
  }

  const btn = document.getElementById('forgot-send-btn');
  btn.disabled = true;
  try {
    const result = await apiPost('forgot-password.php', { email });
    if (!(result.ok && result.data && result.data.success)) {
      errorElement.textContent = serverProblemMessage(result, 'forgot-password.php');
    } else {
      let sent = null;
      try {
        sent = await callMailScript({ action: 'send', email, ticket: result.data.ticket });
      } catch (e) {
        errorElement.textContent = String(e.message || '').indexOf('MAIL_SCRIPT_URL') === 0
          ? e.message
          : 'Could not reach the email service. Check your connection and try again.';
        btn.disabled = false;
        return;
      }
      if (!sent || !sent.ok) {
        errorElement.textContent = 'Could not send the email. Try again in a minute.';
      } else {
        forgotEmail = email;
        document.getElementById('forgot-step-1').hidden = true;
        document.getElementById('forgot-step-2').hidden = false;
        document.getElementById('forgot-notice').textContent =
          "If there's an account for " + email + ", a 6-digit code has been sent. " +
          "Check your spam folder too. It works for 10 minutes. We send one code a minute at most, " +
          "so if you just asked, use the code you already have.";
        document.getElementById('forgot-code').focus();
      }
    }
  } catch (e) {
    errorElement.textContent = serverDownMessage();
  }
  btn.disabled = false;
}

/** Verify the 6-digit email code via the mail script and submit the new password to `reset-password.php`. */
async function handleResetPassword() {
  const errorElement = document.getElementById('forgot-error');
  errorElement.textContent = '';

  const code = document.getElementById('forgot-code').value.trim();
  const password = document.getElementById('forgot-password').value;
  const confirm = document.getElementById('forgot-confirm').value;

  if (!/^\d{6}$/.test(code)) {
    errorElement.textContent = 'Enter the 6-digit code from the email';
    return;
  }
  if (password.length < 8) {
    errorElement.textContent = 'Password must be at least 8 characters';
    return;
  }
  if (password !== confirm) {
    errorElement.textContent = 'Passwords do not match';
    return;
  }

  const btn = document.getElementById('forgot-reset-btn');
  btn.disabled = true;
  try {
    let check;
    try {
      check = await callMailScript({ action: 'verify', email: forgotEmail, code });
    } catch (e) {
      errorElement.textContent = 'Could not reach the email service. Check your connection and try again.';
      btn.disabled = false;
      return;
    }
    if (!check || !check.ok) {
      const why = check && check.error;
      errorElement.textContent = why === 'locked' ? 'Too many wrong tries. Send a new code.'
        : why === 'expired' ? 'That code has expired. Send a new code.'
        : 'That code is wrong. Check the email and try again.';
      btn.disabled = false;
      return;
    }

    const result = await apiPost('reset-password.php', { email: forgotEmail, token: check.token, password });
    if (result.ok && result.data && result.data.success) {
      backToLogin('Password updated. Log in with your new password.');
    } else {
      errorElement.textContent = serverProblemMessage(result, 'reset-password.php');
    }
  } catch (e) {
    errorElement.textContent = serverDownMessage();
  }
  btn.disabled = false;
}

// Initialize authentication when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  initAuthTabs();
  initLoginErrorClearing();
  initRegisterInputRules();
});