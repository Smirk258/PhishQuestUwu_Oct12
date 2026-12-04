/**
 * File: tutorial.js
 * Feature: Onboarding Briefing & Interactive 8-Step How-To-Play Tutorial
 * Purpose: Controls the Pre-Assessment Briefing screen (`window.PreBrief`) and the
 *          8-step visual walkthrough (`window.Tutorial`) covering gameplay mechanics,
 *          all 6 mission types with annotated mock-ups, and the rank ladder.
 */
/* PhishQuest onboarding
   - PreBrief : the screen shown before the pre-assessment (why it exists, what it is and is not)
   - Tutorial : the 8-step "how to play" walkthrough, shown once after the pre-assessment
                and replayable any time from the Mission Hub sidebar.

   Depends on app.js (AppState, Missions, showScreen, icon, rank constants).
   "Seen" state is kept per Student ID in localStorage, the same way the rank-up popup does it,
   so no database change is needed. */
(function () {
'use strict';

/* ================= Pre-assessment briefing ================= */
// PreBrief introduces why the 5-question baseline assessment is taken before training.
const PreBrief = {
  /** Display the pre-assessment briefing screen and move keyboard focus to the start button. */
  show() {
    showScreen('pre-brief');
    const btn = document.getElementById('pb-start-btn');
    if (btn) btn.focus({ preventScroll: true });
  },
  /** Transition from the briefing screen into question 1 of the pre-assessment. */
  begin() {
    showScreen('pre-assessment');
    if (typeof initializePreAssessment === 'function') initializePreAssessment();
  }
};

/* ================= Tutorial ================= */

// ---- "seen" bookkeeping ----
/** Build the per-user localStorage key used to track whether the tutorial was already completed. */
function seenKey() {
  return AppState.currentUser ? 'pq_tutorial_seen_' + AppState.currentUser.username : null;
}
/** Return true if the current user has already seen or skipped the tutorial on this browser. */
function readSeen() {
  const k = seenKey();
  if (!k) return true;               // nobody logged in: never show
  try { return localStorage.getItem(k) === '1'; } catch (e) { return false; }
}
/** Persist the tutorial-seen flag in localStorage for the current user. */
function markSeen() {
  const k = seenKey();
  if (!k) return;
  try { localStorage.setItem(k, '1'); } catch (e) { /* storage blocked: tutorial may show again, nothing breaks */ }
}
// Players who were already playing before this feature existed should not be interrupted.
/** Check whether the current user already has gameplay history (skip auto-tutorial for returning players). */
function hasPlayed() {
  const u = AppState.currentUser;
  if (!u) return false;
  if (u.postAssessmentCompleted || AppState.score > 0) return true;
  for (let i = 1; i <= MISSION_COUNT; i++) {
    const m = AppState.missionProgress[i];
    if (m && m.scenarios && m.scenarios.length) return true;
  }
  return false;
}

// ---- small HTML helpers for the mock-ups ----
const bar = title => '<div class="sv-bar"><span class="sv-dots"><i></i><i></i><i></i></span><span class="sv-bar-title">' + title + '</span></div>';
const pill = (text, ok) => '<div class="tut-pill' + (ok ? ' ok' : '') + '">' + icon(ok ? 'check' : 'flag') + text + '</div>';
const win = (inner, style, cls) => '<div class="sv-win ' + (cls ? cls + ' ' : '') + 'tut-mock"' + (style ? ' style="' + style + '"' : '') + '>' + inner + '</div>';
const bullet = n => '<span class="ob-bullet">' + (n || icon('flag')) + '</span>';

// ---- the mock-ups ----
// Annotated UI preview builders rendered on the right-hand stage for each tutorial slide.
const MOCK = {
  intro() {
    return win(
      bar('Inbox') +
      '<div class="tut-pad">' +
        '<div class="sv-subject" style="margin-bottom:2px">Action required: your account will be deactivated</div>' +
        '<div class="tut-sel"><b>State College IT</b> <span class="tut-addr">&lt;no-reply@statecollege-helpdesk.com&gt;</span><span class="tut-tap"></span></div>' +
        '<span class="sv-cta" style="background:#1a4fc4;margin-top:8px">Verify My Account</span>' +
      '</div>' +
      '<div class="tut-bar2"><span class="tut-count">SELECTED: 1</span><span class="tut-submit">Submit findings</span></div>'
    );
  },
  email() {
    return win(
      bar('Inbox') +
      '<div class="tut-pad">' +
        '<div class="tut-flag"><b>State College IT</b> <span class="tut-addr">&lt;no-reply@statecollege-helpdesk.com&gt;</span></div>' +
        pill('Sender doesn’t match the school') +
        '<div class="tut-flag">Your account will be deactivated in 24 hours.</div>' +
        pill('Pressure to act fast') +
        '<span class="sv-cta" style="background:#1a4fc4">Verify My Account</span>' +
        '<div class="tut-flag plain tut-mono" style="font-size:11px;background:#f1f3f4"><span style="color:#80868b">Link goes to:</span> http://statecollege-verify.co/login</div>' +
        pill('Check where it really goes') +
      '</div>'
    );
  },
  links() {
    const row = (fav, favBg, sec, url) =>
      '<div class="tut-link"><span class="fav" style="background:' + favBg + '">' + fav + '</span>' + sec + '<span class="url">' + url + '</span></div>';
    const lock = '<span class="sec ok">' + icon('lock') + '</span>';
    const warn = '<span class="sec bad">' + icon('alert') + '</span>';
    const grey = '<span class="sec" style="color:#9aa0a6">' + icon('lock') + '</span>';
    return '<div class="tut-links">' +
      row('f', '#1877f2', lock, '<span class="dim">https://www.</span><b>facebook.com</b>') +
      pill('Real: facebook.com owns this', true) +
      row('f', '#1877f2', warn, '<span class="dim">https://www.</span><b>faceb00k-security-login.com</b>') +
      pill('Fake: zeros instead of “o”') +
      row('M', '#6b7280', grey, '<span class="dim">https://microsoft.</span><b>verify-account.xyz</b>') +
      pill('Microsoft is only a subdomain here') +
    '</div>';
  },
  website() {
    return win(
      bar('Sign in') +
      '<div class="tut-pad">' +
        '<div class="tut-urlflag"><span class="sv-nsec">' + icon('alert') + ' Not secure</span><span class="sv-url">http:// paypal-login.com</span></div>' +
        pill('Lookalike address, no padlock') +
        '<div class="tut-flag" style="font-weight:700;color:#b3261e">Your account will be closed in 1 hour!</div>' +
        pill('Scare tactic') +
        '<div class="tut-field flagged tut-mono">Card number: ••••••••••</div>' +
        pill('Asks for more than a login needs') +
      '</div>'
    );
  },
  chat() {
    return win(
      bar('Chat · IT Support') +
      '<div class="sv-chat-body">' +
        '<div class="sv-msg">Hi! This is IT Support. We detected a problem with your account.</div>' +
        '<div class="sv-msg flagged">Send me your password now so I can fix it.</div>' +
        pill('Asks for a password') +
        '<div class="sv-msg me">Wait, is this really IT?</div>' +
        '<div class="sv-msg flagged">No time! Do it now and don’t tell anyone.</div>' +
        pill('Rush and secrecy') +
      '</div>', '', 'sv-chat'
    );
  },
  popup() {
    return win(
      '<div class="tut-alert-top">' + icon('alert') + ' WARNING: VIRUS DETECTED</div>' +
      '<div class="tut-pad">' +
        '<div class="tut-flag">Your device is infected! Call <b>1-800-555-0199</b> now.</div>' +
        pill('Fake virus scare') +
        '<span class="tut-fix">Fix now</span>' +
        pill('Never click or call') +
      '</div>',
      'border:3px solid #202124'
    );
  },
  wifi() {
    const net = (name, sub, cls) =>
      '<div class="tut-net ' + (cls || '') + '">' + icon('wifi') + '<span><b>' + name + '</b><small>' + sub + '</small></span></div>';
    return win(
      bar('Wi-Fi networks') +
      '<div class="tut-pad" style="gap:6px">' +
        net('StateCollege_WiFi', 'Secured · Strong signal') +
        net('StateCollege_WiFi_Free', 'Open · Strong signal', 'flagged') +
        pill('Open copy of the real network') +
        net('HomeNet_2G', 'Secured · Weak signal', 'weak') +
      '</div>'
    );
  },
  ranks() {
    return '<div class="tut-ranks">' + RANK_NAMES.map((name, i) => {
      const min = RANK_MINS[i];
      const max = i < RANK_NAMES.length - 1 ? RANK_MINS[i + 1] - 1 : MAX_SCORE;
      return '<div class="tut-rank' + (i === RANK_NAMES.length - 1 ? ' top' : '') + '">' +
        '<span class="ic-wrap" data-tier="' + (i + 1) + '">' + icon('rank-' + (i + 1)) + '</span>' +
        '<span><b>' + name + '</b><small>' + min + '–' + max + ' pts</small></span></div>';
    }).join('') + '</div>';
  }
};

// ---- the steps ----
const MISSION_STEPS = [
  { n: 1, icon: 'mail',  tile: '#C9B6FF', sub: 'Spot the red flags in a suspicious inbox.', mock: 'email',
    points: [
      ['The sender.', 'Does the address really belong to the school or company it claims to be?'],
      ['Pressure.', 'Threats and deadlines like “24 hours” are meant to make you rush.'],
      ['The button.', 'Its real link can be different. Hover over it, or tap it once on a phone.']
    ] },
  { n: 2, icon: 'link',  tile: '#C6FF3D', sub: 'Tell real domains from fakes.', mock: 'links',
    points: [
      ['Find the bold part.', 'The bold domain is the real owner of the address.'],
      ['Lookalike spelling.', 'Zeros for the letter “o”, doubled letters, or an extra word.'],
      ['Odd endings.', 'Be careful with unusual endings like .xyz or .co.']
    ] },
  { n: 3, icon: 'globe', tile: '#FFC93C', sub: 'Inspect a cloned login page.', mock: 'website',
    points: [
      ['The address bar.', 'Check the spelling and whether the page is marked “Not secure”.'],
      ['Scare banners.', 'Real sites rarely threaten to close your account within the hour.'],
      ['What it asks for.', 'A login page should not ask for card numbers or extra personal details.']
    ] },
  { n: 4, icon: 'chat',  tile: '#FF5D73', sub: 'Catch impersonation in a live chat.', mock: 'chat',
    points: [
      ['Fake authority.', 'Anyone can claim to be IT, a teacher, or your boss.'],
      ['Requests for secrets.', 'Real staff never ask for your password or a one-time code.'],
      ['Rush and secrecy.', '“Do it now” and “don’t tell anyone” are classic tricks.']
    ] },
  { n: 5, icon: 'alert', tile: '#FF9638', sub: 'Dodge fake prizes, virus scares and permission traps.', mock: 'popup',
    points: [
      ['Fake virus alerts.', 'A website cannot scan your device. Never call the number it shows.'],
      ['Too-good prizes.', '“You won!” pop-ups want your details, not to give you a gift.'],
      ['Permission traps.', 'Think before you press Allow, Install or Enable notifications.']
    ] },
  { n: 6, icon: 'wifi',  tile: '#4DE3D1', sub: 'Spot the fake Wi-Fi hotspot before you connect.', mock: 'wifi',
    points: [
      ['Copycat names.', 'Attackers copy the real network name and add words like “Free”.'],
      ['Open networks.', 'The real one is usually protected, while the twin has no password.'],
      ['Login pages.', 'If a Wi-Fi sign-in page asks for your school password, stop.']
    ] }
];

/** Assemble the 8-step tutorial deck (intro + 6 mission breakdowns + rank summary). */
function buildSteps() {
  const steps = [];

  steps.push({
    label: 'HOW TO PLAY',
    copy:
      '<div class="ob-eyebrow">WELCOME, AGENT</div>' +
      '<h2 class="ob-title">Your job: spot the phish</h2>' +
      '<p class="ob-sub">Every scenario hides signs of a scam. Find them before the scammers fool you.</p>' +
      '<ul class="ob-list">' +
        '<li>' + bullet('1') + '<span><b>Look closely at the scene.</b> It could be an email, a link, a web page, a chat, a pop-up or a Wi-Fi network.</span></li>' +
        '<li>' + bullet('2') + '<span><b>Tap anything that looks suspicious.</b> Tapped it by mistake? Tap it again to unselect.</span></li>' +
        '<li>' + bullet('3') + '<span><b>Press Submit findings.</b> You will see what you caught, what you missed, and why.</span></li>' +
      '</ul>' +
      '<div class="ob-chips">' +
        '<span class="ob-chip">' + icon('bulb') + 'Stuck? Use the Hint button</span>' +
        '<span class="ob-chip">' + icon('star') + 'Up to ' + POINTS_PER_SCENARIO + ' points per scenario</span>' +
        '<span class="ob-chip">' + icon('trophy') + 'Climb to Master Hunter</span>' +
      '</div>',
    stage: MOCK.intro
  });

  MISSION_STEPS.forEach(m => {
    const name = (Missions[m.n] && Missions[m.n].name) || ('Mission ' + m.n);
    const num = '0' + m.n;
    steps.push({
      label: 'MISSION ' + num,
      copy:
        '<div class="ob-tile" style="background:' + m.tile + ';--ic-cut:' + m.tile + '">' + icon(m.icon) + '</div>' +
        '<div class="ob-eyebrow">MISSION ' + num + '</div>' +
        '<h2 class="ob-title">' + name + '</h2>' +
        '<p class="ob-sub">' + m.sub + '</p>' +
        '<div class="ob-list-label">WHAT TO LOOK FOR</div>' +
        '<ul class="ob-list">' +
          m.points.map(p => '<li>' + bullet() + '<span><b>' + p[0] + '</b> ' + p[1] + '</span></li>').join('') +
        '</ul>',
      stage: MOCK[m.mock]
    });
  });

  steps.push({
    label: 'READY',
    copy:
      '<div class="ob-eyebrow">READY, AGENT?</div>' +
      '<h2 class="ob-title">Time to hunt</h2>' +
      '<p class="ob-sub">Finish the missions to earn points and climb the ranks. Score perfectly on every scenario to unlock Quick Game.</p>' +
      '<ul class="ob-list">' +
        '<li>' + bullet('1') + '<span><b>' + MISSION_COUNT + ' missions.</b> ' + SCENARIOS_PER_MISSION + ' scenarios each, from easy to tricky.</span></li>' +
        '<li>' + bullet('2') + '<span><b>Learn from every answer.</b> After each scenario you will see exactly why.</span></li>' +
        '<li>' + bullet('3') + '<span><b>Retake the tutorial anytime.</b> Replay it from the Missions page.</span></li>' +
      '</ul>',
    stage: MOCK.ranks
  });

  return steps;
}

// ---- controller ----
let steps = [];
let idx = 0;
let replay = false;

const $ = id => document.getElementById(id);

/** Render the active tutorial step, progress segments, navigation buttons, and transition animation. */
function render() {
  const s = steps[idx];
  const total = steps.length;

  $('tut-step-label').textContent = s.label + ' · ' + (idx + 1) + '/' + total;
  $('tut-segs').innerHTML = steps.map((_, i) => '<i class="' + (i < idx ? 'done' : i === idx ? 'now' : '') + '"></i>').join('');
  $('tut-copy').innerHTML = s.copy;
  $('tut-stage').innerHTML = s.stage();

  const last = idx === total - 1;
  $('tut-back').hidden = idx === 0;
  const next = $('tut-next');
  next.className = 'btn ' + (last ? 'btn-primary' : 'btn-violet');
  next.innerHTML = last
    ? (replay ? 'Back to missions' : 'Start training') + ' ' + icon('arrow')
    : 'Next ' + icon('arrow');

  const card = $('tut-card');
  card.classList.remove('swap');
  void card.offsetWidth;            // restart the entrance animation
  card.classList.add('swap');
}

/** Open the tutorial screen from step 1 (`opts.replay` toggles replay button labels). */
function open(opts) {
  replay = !!(opts && opts.replay);
  steps = buildSteps();
  idx = 0;
  $('tut-skip-label').textContent = replay ? 'Exit tutorial' : 'Skip tutorial';
  showScreen('tutorial');
  render();
  $('tut-next').focus({ preventScroll: true });
}

/** Mark the tutorial as seen and return the user to the Mission Hub. */
function finish() {
  markSeen();
  showScreen('mission-hub');
}

/** Advance to the next tutorial step, or finish when on the final slide. */
function next() { if (idx < steps.length - 1) { idx++; render(); } else finish(); }
/** Return to the previous tutorial step. */
function back() { if (idx > 0) { idx--; render(); } }

/** Return true when the current user has not seen the tutorial and has no prior progress. */
function pending() {
  if (readSeen()) return false;
  if (hasPlayed()) { markSeen(); return false; }
  return true;
}

/** Bind click and arrow-key navigation handlers for the tutorial screen. */
function init() {
  const nextBtn = $('tut-next'), backBtn = $('tut-back'), skipBtn = $('tut-skip');
  if (!nextBtn) return;
  nextBtn.addEventListener('click', next);
  backBtn.addEventListener('click', back);
  skipBtn.addEventListener('click', finish);
  document.addEventListener('keydown', e => {
    const scr = $('tutorial-screen');
    if (!scr || !scr.classList.contains('active')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  });
}
init();

window.PreBrief = PreBrief;
window.Tutorial = { open, pending, finish };
})();