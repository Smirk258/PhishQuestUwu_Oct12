/**
 * File: sfx.js
 * Feature: Synthesized Web Audio Sound Effects (SFX)
 * Purpose: Generates lightweight UI and gameplay sound effects using the Web Audio API
 *          (no external audio files), persists mute state in localStorage (`pq_sound`),
 *          and automatically attaches click audio feedback to interactive controls.
 */
/* PhishQuest sound effects: small synthesized sounds, no audio files needed.
   Each kind of interaction has its own sound:
     tap     any normal button            select  tapping a red flag (on / off)
     nav     menu items + logo            open / close  rank popup
     start   starting a mission           submit  submit findings / check
     next    next scenario                hint    hint button
     warn    empty-submit warning         result  perfect / good / ok / miss
   Mute from the browser console with: SFX.setEnabled(false) */
(function () {
  'use strict';
  var ctx = null, master = null, wet = null, noiseBuf = null;
  var enabled = true;
  try { enabled = localStorage.getItem('pq_sound') !== 'off'; } catch (e) {}

  /** Build a stereo decaying noise impulse response buffer for subtle room reverb. */
  function makeImpulse(c, secs, decay) {
    var len = Math.floor(c.sampleRate * secs);
    var buf = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = buf.getChannelData(ch);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  /** Lazily initialize and resume the shared AudioContext, compressor, reverb, and noise buffer. */
  function audio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      var comp = ctx.createDynamicsCompressor();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
      // light room reverb so the sounds feel soft and polished
      var conv = ctx.createConvolver();
      conv.buffer = makeImpulse(ctx, 0.7, 2.6);
      wet = ctx.createGain();
      wet.gain.value = 0.16;
      wet.connect(conv); conv.connect(master);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var nd = noiseBuf.getChannelData(0);
      for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /** Route an audio node to both the dry master bus and wet reverb bus. */
  function out(node) { node.connect(master); node.connect(wet); }

  // A single note with a quick attack and smooth fade (optionally gliding to f2)
  function tone(f, t0, dur, vol, type, f2) {
    var c = audio();
    if (!c || !enabled) return;
    var t = c.currentTime + t0;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); out(g);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // A glassy chime: the note plus two quiet overtones
  function bell(f, t0, vol) {
    tone(f, t0, 0.6, vol, 'sine');
    tone(f * 2.76, t0, 0.25, vol * 0.22, 'sine');
    tone(f * 4.1, t0, 0.12, vol * 0.08, 'sine');
  }

  // A soft airy sweep (filtered noise)
  function swoosh(t0, dur, vol, f0, f1) {
    var c = audio();
    if (!c || !enabled) return;
    var t = c.currentTime + t0;
    var s = c.createBufferSource();
    s.buffer = noiseBuf;
    var f = c.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); out(g);
    s.start(t, 0, dur + 0.05);
  }

  // Public SFX API exposed on window.SFX for gameplay, onboarding, and UI feedback.
  var SFX = {
    // normal buttons: a soft bubble pop
    tap: function () { tone(330, 0, 0.09, 0.09, 'sine', 640); },
    // tiny tick for small toggles (tabs, show password)
    tick: function () { tone(1100, 0, 0.035, 0.05, 'triangle'); },
    // tapping a red flag: bright pop when picked, lower pop when removed
    select: function (on) {
      if (on) { tone(560, 0, 0.08, 0.09, 'sine', 900); bell(1320, 0.03, 0.035); }
      else { tone(520, 0, 0.08, 0.06, 'sine', 300); }
    },
    // menu items and logo: light swipe
    nav: function () { swoosh(0, 0.16, 0.05, 500, 2000); tone(300, 0, 0.07, 0.05, 'sine', 480); },
    // rank popup open / close
    open: function () { swoosh(0, 0.2, 0.05, 400, 2200); bell(880, 0.08, 0.05); },
    close: function () { swoosh(0, 0.16, 0.04, 2000, 450); tone(420, 0, 0.08, 0.05, 'sine', 260); },
    // starting a mission: rising launch
    start: function () {
      swoosh(0, 0.24, 0.05, 300, 2400);
      tone(392, 0, 0.12, 0.07, 'triangle'); tone(523, 0.08, 0.12, 0.07, 'triangle'); tone(784, 0.16, 0.2, 0.07, 'triangle');
    },
    // submit findings / check answer: confident lock-in
    submit: function () { tone(190, 0, 0.14, 0.12, 'triangle', 95); tone(900, 0, 0.04, 0.04, 'triangle'); },
    // next scenario: quick forward swipe
    next: function () { swoosh(0, 0.12, 0.04, 800, 2600); tone(520, 0, 0.06, 0.06, 'sine', 760); },
    // hint: little sparkle
    hint: function () { bell(1568, 0, 0.04); bell(2093, 0.05, 0.035); bell(2637, 0.1, 0.03); },
    // submitted with nothing selected: gentle "hmm"
    warn: function () { tone(330, 0.05, 0.14, 0.07, 'triangle'); tone(262, 0.17, 0.2, 0.07, 'triangle'); },
    // logout confirmed: soft descending goodbye
    bye: function () { bell(784, 0, 0.05); bell(587, 0.11, 0.05); bell(440, 0.22, 0.05); },
    // scenario results
    perfect: function () {
      bell(523, 0, 0.07); bell(659, 0.08, 0.07); bell(784, 0.16, 0.07); bell(1047, 0.24, 0.09);
      swoosh(0.22, 0.4, 0.03, 3000, 7000);
    },
    // new rank: bigger fanfare than a normal result
    rankup: function () {
      swoosh(0, 0.35, 0.06, 300, 3200);
      bell(523, 0.1, 0.07); bell(659, 0.2, 0.07); bell(784, 0.3, 0.07); bell(1047, 0.4, 0.08);
      bell(784, 0.62, 0.06); bell(1047, 0.62, 0.06); bell(1319, 0.62, 0.07);
      swoosh(0.6, 0.6, 0.03, 3000, 8000);
    },
    good: function () { bell(784, 0, 0.07); bell(988, 0.09, 0.07); bell(1175, 0.18, 0.07); },
    ok: function () { bell(659, 0, 0.06); bell(523, 0.12, 0.05); },
    miss: function () { tone(260, 0, 0.24, 0.1, 'sine', 150); tone(195, 0.02, 0.26, 0.06, 'triangle', 110); },
    /** Play the appropriate result cue ('perfect', 'good', 'ok', or 'miss'). */
    result: function (kind) {
      if (SFX[kind] && (kind === 'perfect' || kind === 'good' || kind === 'ok' || kind === 'miss')) SFX[kind]();
      else SFX.miss();
    },
    /** Enable or disable sound effects and save the preference in localStorage. */
    setEnabled: function (on) {
      enabled = !!on;
      try { localStorage.setItem('pq_sound', enabled ? 'on' : 'off'); } catch (e) {}
    }
  };
  window.SFX = SFX;

  // Pick the right sound for a clicked control
  var CLICKABLE = '.btn, .nav-item, .mission-action-btn, .auth-btn, .auth-tab, .agent-badge-btn, .rank-close-btn, .side-brand, .pw-toggle';
  /** Map a clicked DOM element to its SFX method name based on class or onclick handler. */
  function kindFor(el) {
    var oc = el.getAttribute('onclick') || '';
    if (el.matches('.rank-close-btn') || oc.indexOf('hideRankPopup') > -1) return 'close';
    if (el.matches('.agent-badge-btn')) return 'open';
    if (el.matches('.side-brand, .nav-item')) return 'nav';
    if (el.matches('.mission-action-btn') || /startMission|QuickGame\.start|startPostAssessment/.test(oc)) return 'start';
    if (/submitMissionFindings|QuickGame\.check|QuickGame\.none/.test(oc)) return 'submit';
    if (oc.indexOf('showHint') > -1) return 'hint';
    if (/nextScenario|QuickGame\.next|nextPreAssessment|nextPostAssessment/.test(oc)) return 'next';
    if (oc.indexOf('confirmLogoutYes') > -1) return 'bye';
    if (el.matches('.pw-toggle, .auth-tab')) return 'tick';
    return 'tap';
  }

  // Global capture-phase click listener so buttons play audio without inline sound calls.
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest(CLICKABLE);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    SFX[kindFor(el)]();
  }, true);
})();