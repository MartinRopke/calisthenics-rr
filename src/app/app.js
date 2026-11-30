import { createSounds, isoDate } from '../shared/index.js';
import { SLOTS, LADDERS, VIDEOS, WIKI_BASE, ytUrl, ladderOf } from '../exercises/index.js';
import { prescribe } from '../progression/index.js';
import { SLOT_ORDER, WARMUP, warmupItems } from '../programs/index.js';
import { start, advance, readout } from '../workout/index.js';
import {
  defaultState,
  applyFinish,
  seriesFor,
  sessionSummaryText,
  createHistoryStore,
  mergeBackup,
  pickLevel,
  pickPath,
  toggleSetting,
  adjustRest,
  swapWarmup,
  deleteSession,
  startOver,
} from '../history/index.js';
import {
  ICON_EQUIP,
  amountText,
  countText,
  esc,
  shortDate,
  todayProjection,
  viewToday,
  viewProgress,
  viewSettings,
  tabbar,
  videoEmbedUrl,
  videoWatchUrl,
  videoCommand,
} from './views.js';
import { createAppStore, initialState } from './store.ts';
import { createWakeLock } from './wake-lock.ts';

const historyStore = createHistoryStore();
const app = createAppStore({ advance, applyFinish }, initialState(defaultState()));
const appState = app.getState;
// WHY: every change to the history is a rule of history/, applied here and saved.
const changeHistory = (change, ...args) => {
  const before = appState().data;
  app.dispatch({ type: 'historyChanged', data: change(before, ...args) });
  if (appState().data !== before) save();
};
const sounds = createSounds({
  AudioContextClass: window.AudioContext || window.webkitAudioContext,
  vibrate: navigator.vibrate ? (ms) => navigator.vibrate(ms) : null,
});
const wakeLock = createWakeLock(navigator.wakeLock);
let tickTimer = null,
  toastTimer = null;

const $ = (s) => {
  return document.querySelector(s);
};

const save = () => {
  historyStore.save(appState().data);
};
historyStore.onStatus(() => {
  if (appState().tab === 'settings') render();
});

const saveDraft = () => {
  historyStore.saveDraft(appState().workout);
};
const clearDraft = () => {
  historyStore.clearDraft();
};
const loadDraft = () => {
  return historyStore.loadDraft();
};

const toast = (msg) => {
  const t = $('#toast');
  t.innerHTML = '<div class="toast" role="status">' + esc(msg) + '</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.innerHTML = '';
  }, 2200);
};

// WHY: a picked day past the end of the week's plan shows today again.
const shownDay = () => {
  const { data, dayIdx } = appState();
  return dayIdx > todayProjection(data, isoDate()).proj.length ? 0 : dayIdx;
};
// WHY: a rest time stepper is pressed several times in a row, so the redraw after each press keeps
// the keyboard focus on it.
const STEPPERS = ['rest-main', 'rest-core'];
const focusedStepper = () => {
  const el = document.activeElement;
  if (!el || !el.dataset || !STEPPERS.includes(el.dataset.act)) return '';
  return '[data-act="' + el.dataset.act + '"][data-d="' + el.dataset.d + '"]';
};
let lastTab = '';
const render = () => {
  const { data, tab, progTab, workout } = appState();
  let v;
  if (tab === 'today') {
    v = viewToday(data, {
      today: isoDate(),
      now: new Date(),
      draft: workout ? null : loadDraft(),
      dayIdx: shownDay(),
    });
  } else if (tab === 'progress') v = viewProgress(data, { today: isoDate(), progTab: progTab });
  else v = viewSettings(data, { sync: historyStore.status() });
  const stepper = focusedStepper();
  $('#app').innerHTML =
    '<div class="' + (tab !== lastTab ? 'view-enter' : '') + '">' + v + '</div>' + tabbar(tab);
  lastTab = tab;
  if (stepper) $('#app ' + stepper).focus({ preventScroll: true });
};

// WHY: the box shows the thumbnail and loads the player only on tap, which saves data and keeps the
// video from restarting on every screen.
const videoHtml = (key, q) => {
  const v = VIDEOS[key];
  if (!v)
    return (
      '<a class="vid-link" href="' +
      ytUrl(q) +
      '" target="_blank" rel="noopener">Search for a video on YouTube</a>'
    );
  return (
    '<div class="vid-box"><div class="vid"><iframe src="' +
    videoEmbedUrl(v.id) +
    '" title="' +
    esc(v.t) +
    '" loading="lazy" onload="this.classList.add(&quot;ok&quot;)" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>' +
    '<a class="vid-fallback" href="' +
    videoWatchUrl(v.id) +
    '" target="_blank" rel="noopener">Video not loading? Open on YouTube</a></div>' +
    '<p class="vid-cap">' +
    esc(v.t) +
    ' · ' +
    esc(v.c) +
    '</p></div>'
  );
};
// WHY: cc_load_policy=0 in the URL is only a default, so after the player loads (and again when it
// reports ready) it is told to unload its captions module.
const YT_ORIGIN = 'https://www.youtube-nocookie.com';
const muteCaptions = (frame) => {
  const send = () => {
    try {
      const w = frame.contentWindow;
      w.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT_ORIGIN);
      w.postMessage(videoCommand('unloadModule', ['captions']), YT_ORIGIN);
    } catch {
      // WHY: the frame is gone or not ready, and the next try will do.
    }
  };
  for (let ms = 0; ms <= 20000; ms += ms < 3000 ? 600 : 2000) setTimeout(send, ms);
};
document.addEventListener(
  'load',
  (e) => {
    if (e.target && e.target.tagName === 'IFRAME' && e.target.closest('.vid'))
      muteCaptions(e.target);
  },
  true
);
// WHY: the player reports onReady once, and later messages (many position updates per second) are ignored.
const readySeen = new WeakSet();
window.addEventListener('message', (e) => {
  if (e.origin !== YT_ORIGIN || typeof e.data !== 'string') return;
  let msg;
  try {
    msg = JSON.parse(e.data);
  } catch {
    return;
  }
  if (!msg || msg.event !== 'onReady') return;
  const frame = [...document.querySelectorAll('.vid iframe')].find(
    (f) => f.contentWindow === e.source
  );
  if (frame && !readySeen.has(frame)) {
    readySeen.add(frame);
    muteCaptions(frame);
  }
});
const warmSwap = (it) => {
  const base = WARMUP.filter((w) => {
    return w.id === (it.base || it.id);
  })[0];
  if (!base || !base.alts) return '';
  const cur = it.base ? it.id : '';
  return (
    '<div class="swap"><p class="muted small">No equipment? Swap it. Swaps are not from the guide.</p><div class="pathsel" role="group" aria-label="Swap exercise">' +
    '<button data-act="warm-swap" data-base="' +
    base.id +
    '" data-alt="" aria-pressed="' +
    !cur +
    '">' +
    'Band or t-shirt' +
    '</button>' +
    base.alts
      .map((a) => {
        return (
          '<button data-act="warm-swap" data-base="' +
          base.id +
          '" data-alt="' +
          a.id +
          '" aria-pressed="' +
          (cur === a.id) +
          '">' +
          esc(a.label) +
          '</button>'
        );
      })
      .join('') +
    '</div></div>'
  );
};
const vidTabs = (lvl) => {
  if (!lvl.setup || !lvl.setup.length) return '';
  const q = esc(lvl.q + ' tutorial');
  return (
    '<div class="pathsel" role="group" aria-label="Equipment options"><button data-act="vid-tab" data-key="' +
    lvl.id +
    '" data-q="' +
    q +
    '" aria-pressed="true">' +
    esc(lvl.std) +
    '</button>' +
    lvl.setup
      .map((o) => {
        return (
          '<button data-act="vid-tab" data-key="' +
          (o.k || '') +
          '" data-q="' +
          esc(lvl.q + ' ' + (o.q || 'at home')) +
          '" aria-pressed="false">' +
          esc(o.label) +
          '</button>'
        );
      })
      .join('') +
    '</div>'
  );
};
const vidBlock = (lvl) => {
  return (
    '<div class="vid-wrap">' +
    vidTabs(lvl) +
    '<div class="vid-slot">' +
    videoHtml(lvl.id, lvl.q + ' tutorial') +
    '</div></div>'
  );
};
const openSheet = (slot, ctx, lvlId) => {
  app.dispatch({ type: 'sheet', sheet: { kind: 'exercise', slot, ctx, lvlId: lvlId || '' } });
};
const lockPage = (on) => {
  document.documentElement.classList.toggle('no-scroll', on);
  document.body.classList.toggle('no-scroll', on);
};
const closeSheet = () => {
  app.dispatch({ type: 'sheet', sheet: null });
};
const levelLocked = (sheetCtx) => {
  const W = appState().workout;
  return !!(
    W &&
    sheetCtx.ctx === 'workout' &&
    W.logged[sheetCtx.slot] &&
    W.logged[sheetCtx.slot].sets.length
  );
};
const renderSheet = () => {
  const sheet = appState().sheet;
  if (!sheet) {
    $('#sheet').innerHTML = '';
    lockPage(!!appState().workout);
  } else if (sheet.kind === 'warm') renderWarm(sheet.id);
  else if (sheet.kind === 'confirm') renderConfirm(sheet);
  else renderExercise(sheet);
};
const renderExercise = (sheetCtx) => {
  lockPage(true);
  const state = appState().data;
  const slot = sheetCtx.slot,
    S = SLOTS[slot],
    lad = ladderOf(state, slot);
  let cur = state.levels[slot].idx,
    lvl = lad[cur];
  const preview = !!sheetCtx.lvlId;
  if (preview)
    lad.forEach((l, i) => {
      if (l.id === sheetCtx.lvlId) {
        lvl = l;
        cur = i;
      }
    });
  const locked = levelLocked(sheetCtx);
  const li = (arr) => {
    return (
      '<ul class="bul">' +
      arr
        .map((c) => {
          return '<li>' + esc(c) + '</li>';
        })
        .join('') +
      '</ul>'
    );
  };
  let cuesHtml = lvl.cues.length ? li(lvl.cues) : li(S.general || []);
  if (lvl.cues.length && S.general && S.general.length)
    cuesHtml += '<h3>Form for every level</h3>' + li(S.general);
  const ladHtml =
    '<div class="ladder">' +
    lad
      .map((l, i) => {
        return (
          '<button class="' +
          (i < cur ? 'done' : i === cur ? 'cur' : '') +
          (locked && i !== cur ? ' lock' : '') +
          '" data-act="pick-level" data-slot="' +
          slot +
          '" data-i="' +
          i +
          '"' +
          (locked ? ' disabled' : '') +
          '><span class="mark"></span><span>' +
          esc(l.name) +
          (i === cur ? ' · now' : '') +
          '</span></button>'
        );
      })
      .join('') +
    '</div>';
  const paths = LADDERS[slot].paths;
  let pathHtml = '';
  if (Object.keys(paths).length > 1 && !(sheetCtx.ctx === 'workout')) {
    pathHtml =
      '<h3>Variation</h3><div class="pathsel">' +
      Object.keys(paths)
        .map((k) => {
          return (
            '<button data-act="set-path" data-slot="' +
            slot +
            '" data-path="' +
            k +
            '" aria-pressed="' +
            (k === state.levels[slot].path) +
            '">' +
            esc(paths[k].label) +
            '</button>'
          );
        })
        .join('') +
      '</div>';
  }
  const hist = seriesFor(state, slot)
    .slice(-3)
    .reverse()
    .map((s) => {
      return (
        '<li>' +
        shortDate(s.date) +
        ' · ' +
        esc(s.name) +
        ' · ' +
        s.sets.join(' · ') +
        (s.kind === 'hold' ? ' s' : '') +
        '</li>'
      );
    })
    .join('');
  const html =
    '<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' +
    esc(lvl.name) +
    '"><div class="grab"></div>' +
    '<h2>' +
    esc(lvl.name) +
    '</h2><p class="muted" style="margin-top:6px">' +
    esc(S.label) +
    '. Works ' +
    esc(S.muscles.charAt(0).toLowerCase() + S.muscles.slice(1)) +
    '.</p>' +
    (lvl.equip
      ? '<span class="chip">' + ICON_EQUIP + ' Needs: ' + esc(lvl.equip) + '</span>'
      : '') +
    '<h3>How to</h3>' +
    cuesHtml +
    (lvl.note ? '<div class="note">' + esc(lvl.note) + '</div>' : '') +
    '<h3>Video</h3>' +
    vidBlock(lvl) +
    '<div class="links"><a href="' +
    ytUrl(lvl.q + ' tutorial') +
    '" target="_blank" rel="noopener">More videos on YouTube</a><a href="' +
    WIKI_BASE +
    S.wiki +
    '" target="_blank" rel="noopener">Guide on the r/bodyweightfitness wiki</a></div>' +
    (preview
      ? '<p class="muted small" style="margin-top:14px">This is a preview of a future workout. Your level only changes when you finish workouts.</p>'
      : '<h3>Progression ladder</h3>' +
        (locked
          ? '<p class="muted small" style="margin-bottom:6px">You already did sets of this exercise today, so the level can only change in your next workout.</p>'
          : '<p class="muted small" style="margin-bottom:6px">Tap a level to switch to it. Use it to adjust your starting point.</p>') +
        ladHtml +
        pathHtml) +
    (hist && !preview ? '<h3>Recent records</h3><ul class="bul">' + hist + '</ul>' : '') +
    '<div class="btn-row" style="margin-top:22px"><button class="btn ghost" data-act="sheet-close">Close</button></div></div>';
  $('#sheet').innerHTML = html;
};

// WHY: a future day picked on Today shows the warm-up of that day.
const warmFor = (id) => {
  const { data } = appState(),
    d = shownDay(),
    preview = d > 0 ? todayProjection(data, isoDate()).proj[d - 1].warm : null;
  return (preview || warmupItems(data)).filter((x) => {
    return x.id === id;
  })[0];
};
const renderWarm = (id) => {
  const it = warmFor(id);
  $('#sheet').innerHTML =
    '<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' +
    esc(it.name) +
    '"><div class="grab"></div>' +
    '<h2>' +
    esc(it.name) +
    '</h2><p class="muted" style="margin-top:6px">Warm-up. ' +
    esc(it.n + ' ' + it.unit) +
    '.</p>' +
    (it.equip ? '<span class="chip">' + ICON_EQUIP + ' Needs: ' + esc(it.equip) + '</span>' : '') +
    '<h3>How to</h3><ul class="bul">' +
    it.how
      .map((c) => {
        return '<li>' + esc(c) + '</li>';
      })
      .join('') +
    '</ul>' +
    (it.q ? '<h3>Video</h3>' + videoHtml('w.' + it.id, it.q) : '') +
    '<div class="btn-row" style="margin-top:22px"><button class="btn ghost" data-act="sheet-close">Close</button></div></div>';
};

const confirmBox = (title, text, buttons) => {
  app.dispatch({ type: 'sheet', sheet: { kind: 'confirm', title, text, buttons } });
};
const renderConfirm = ({ title, text, buttons }) => {
  $('#sheet').innerHTML =
    '<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="' +
    esc(title) +
    '"><div class="grab"></div><h2>' +
    esc(title) +
    '</h2><p class="muted" style="margin-top:8px">' +
    esc(text) +
    '</p><div style="margin-top:18px;display:grid;gap:10px">' +
    buttons
      .map((b) => {
        return (
          '<button class="btn ' +
          (b.cls || '') +
          '" data-act="' +
          b.act +
          '"' +
          (b.id ? ' data-id="' + esc(b.id) + '"' : '') +
          '>' +
          esc(b.label) +
          '</button>'
        );
      })
      .join('') +
    '</div></div>';
};

const playSounds = (names) => names.forEach(sounds.play);
const prepAudio = () => {
  sounds.wake();
  wakeLock.acquire();
};
// WHY: a quiet event (the timer tick) saves the draft only when the screen moved or a sound played.
const send = (event, quiet = false) => {
  const before = appState().workoutView,
    r = app.dispatch({ type: 'workoutEvent', event, now: Date.now(), quiet });
  playSounds(r.sounds);
  if (r.finished) {
    if (r.finished.session) save();
    clearDraft();
    stopTick();
    return;
  }
  if (appState().workoutView !== before || r.sounds.length) saveDraft();
};
const startWorkout = () => {
  app.dispatch({ type: 'workoutStarted', workout: start(appState().data, Date.now()) });
  prepAudio();
  startTick();
  saveDraft();
};
const resumeWorkout = () => {
  const draft = loadDraft();
  if (!draft) {
    render();
    return;
  }
  app.dispatch({ type: 'workoutStarted', workout: draft });
  prepAudio();
  startTick();
  // WHY: a rest that ran out while the app was away moves on at once.
  send({ type: 'tick' }, true);
};
const startTick = () => {
  clearInterval(tickTimer);
  tickTimer = setInterval(tick, 250);
};
const stopTick = () => {
  clearInterval(tickTimer);
  tickTimer = null;
  wakeLock.release();
};
const fmtClock = (secs) => {
  const sec = Math.max(0, Math.ceil(secs));
  const m = Math.floor(sec / 60),
    s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
};
const subUpdate = (label, pct) => {
  const b = $('#subBar'),
    l = $('#subLabel');
  if (b) b.style.width = Math.max(0, Math.min(100, pct)) + '%';
  if (l) l.textContent = label;
};
const timerText = (ro) => {
  if (ro.countdown) return String(ro.countdown);
  return Math.max(0, Math.ceil(ro.remaining)) + ' s';
};
// WHY: the time only changes once the count starts, so the adjust buttons are off during the 3, 2, 1.
const lockAdj = (act, on) => {
  const bs = document.querySelectorAll('[data-act="' + act + '"]');
  for (let i = 0; i < bs.length; i++) bs[i].disabled = on;
};
const pauseBtn = () => {
  return (
    '<button class="btn ghost" data-act="w-pause">' +
    (appState().workout.pausedAt ? 'Resume' : 'Pause') +
    '</button>'
  );
};
const tick = () => {
  const ticking = appState().workout;
  if (!ticking || ticking.phase === 'summary' || ticking.pausedAt) return;
  // WHY: the browser may suspend the audio mid-workout, so it is woken every second and no beep is lost.
  if (sounds.state() && sounds.state() !== 'running') sounds.wake();
  send({ type: 'tick' }, true);
  // WHY: the tick may have finished the workout.
  const W = appState().workout;
  if (!W || W.phase === 'summary') return;
  const ro = readout(W, Date.now());
  if (ro.phase === 'rest') {
    const el = $('#restTime');
    if (el) el.textContent = fmtClock(ro.remaining);
    subUpdate(fmtClock(ro.remaining), 100 * (1 - ro.remaining / ro.total));
  } else if (ro.phase === 'warmup' && (ro.remaining ?? null) !== null) {
    const we = $('#warmTime');
    if (we) we.textContent = timerText(ro);
    lockAdj('w-warm-adj', ro.countdown > 0);
  } else if (ro.phase === 'set' && (ro.remaining ?? null) !== null) {
    const el2 = $('#holdTime');
    if (el2) el2.textContent = timerText(ro);
  }
};
const groupLabel = (step) => {
  if (step.group === 'core') return 'Core';
  return 'Pair ' + step.group.slice(1) + ' of 3';
};
let lastKey = '';
const renderWorkout = () => {
  const { workout: W, summary } = appState();
  const ov = $('#overlay');
  if (!W) {
    ov.innerHTML = '';
    document.body.classList.remove('no-scroll');
    return;
  }
  const ro = readout(W, Date.now());
  const segs = () => {
    const p = ro.progress;
    let h = '';
    for (let q = 0; q < p.total; q++)
      h += '<i class="' + (q < p.done ? 'done' : q === p.done ? 'cur' : '') + '"></i>';
    return (
      '<div class="w-segs" role="progressbar" aria-valuenow="' +
      p.done +
      '" aria-valuemin="0" aria-valuemax="' +
      p.total +
      '" aria-label="Workout progress">' +
      h +
      '</div>'
    );
  };
  const top = (label, pct, sub) => {
    return (
      '<div class="w-head"><div class="w-top"><button class="w-x" data-act="w-exit" aria-label="Leave workout">×</button><div class="w-bars"><div class="w-row">' +
      segs() +
      '<span class="w-count">' +
      label +
      '</span></div>' +
      (sub || '') +
      '</div></div></div>'
    );
  };
  const topFor = (sub) => {
    const p = ro.progress;
    return top(Math.min(p.done + 1, p.total) + '/' + p.total, (100 * p.done) / p.total, sub);
  };
  const subTime = (label, pct) => {
    return (
      '<div class="w-row"><div class="w-prog sub"><i id="subBar" style="width:' +
      pct +
      '%"></i></div><span class="w-count" id="subLabel">' +
      label +
      '</span></div>'
    );
  };
  let body = '';
  if (W.phase === 'warmup') {
    const items = W.warmup,
      wi = Math.min(W.warmI, items.length - 1),
      it = items[wi];
    const hero =
      it.secs && W.warmEnd
        ? '<div class="w-hero timer"><button data-act="w-warm-adj" data-d="-20" aria-label="Minus 20 seconds"' +
          (ro.countdown ? ' disabled' : '') +
          '>−20</button><span class="num" id="warmTime">' +
          timerText(ro) +
          '</span><button data-act="w-warm-adj" data-d="20" aria-label="Plus 20 seconds"' +
          (ro.countdown ? ' disabled' : '') +
          '>+20</button></div>'
        : '<div class="w-hero"><span class="num">' +
          esc(it.n) +
          '</span><span class="unit">' +
          esc(it.unit) +
          '</span></div>';
    const main =
      it.secs && W.warmEnd
        ? pauseBtn() + '<button class="btn tape" data-act="w-warm-next">Done</button>'
        : it.secs
          ? '<button class="btn ghost" data-act="w-warm-timer">Start timer</button><button class="btn tape" data-act="w-warm-next">Done</button>'
          : '<button class="btn tape" data-act="w-warm-next">Done</button>';
    body =
      topFor('') +
      '<div class="w-body"><div class="w-title"><p class="w-group">Warm-up · Item ' +
      (wi + 1) +
      ' of ' +
      items.length +
      '</p><h1 class="w-name">' +
      esc(it.name) +
      '</h1></div>' +
      hero +
      '<p class="w-cue"><span>' +
      esc(it.how.join(' · ')) +
      '</span></p>' +
      warmSwap(it) +
      '<div class="vid-keep">' +
      (it.q ? videoHtml('w.' + it.id, it.q) : '') +
      '</div>' +
      '<div class="w-actions">' +
      main +
      '</div>' +
      '<div class="w-links">' +
      (wi > 0 ? '<button data-act="w-warm-back">Back</button>' : '') +
      '<button data-act="w-warm-skip" aria-label="Skip this item">Skip</button><button data-act="w-begin" aria-label="Skip warm-up">Skip all</button><button data-act="w-finish-ask" aria-label="Finish workout">Finish</button></div></div>';
  } else if (W.phase === 'set') {
    const st = W.steps[W.i],
      lvl = W.logged[st.slot].level,
      S = SLOTS[st.slot],
      L = W.logged[st.slot],
      tg = L.targets[st.set - 1];
    let unit = lvl.kind === 'hold' ? 'seconds' : 'reps';
    if (lvl.perSide) unit += ' per side';
    const sidesHtml = lvl.perSide
      ? '<div class="sides" aria-label="Sides"><span class="' +
        (W.side ? 'done' : 'cur') +
        '">Right side</span><span class="' +
        (W.side ? 'cur' : '') +
        '">Left side</span></div>'
      : '';
    const hitBtn = '<button class="btn tape" data-act="w-log" data-hit="1">Hit target</button>',
      missBtn = '<button class="btn ghost" data-act="w-log" data-hit="0">Missed</button>';
    let hero, actions;
    if (lvl.kind === 'hold' && W.holdStart) {
      hero =
        '<div class="w-hero"><span class="num" id="holdTime">' + timerText(ro) + '</span></div>';
      actions =
        pauseBtn() +
        '<button class="btn ghost" data-act="w-log" data-hit="0">Stop, missed</button>';
    } else {
      hero =
        '<div class="w-hero"><span class="num">' +
        tg +
        '</span><span class="unit">' +
        unit +
        ' target</span></div>';
      actions =
        lvl.kind === 'hold'
          ? missBtn +
            '<button class="btn ghost" data-act="w-hold-start">Start timer</button>' +
            hitBtn
          : missBtn + hitBtn;
    }
    body =
      topFor('') +
      '<div class="w-body"><div class="w-title"><p class="w-group">' +
      groupLabel(st) +
      ' · Set ' +
      st.set +
      ' of 3</p><h1 class="w-name">' +
      esc(lvl.name) +
      '</h1></div>' +
      hero +
      sidesHtml +
      '<p class="w-cue"><span>' +
      esc(lvl.cues[0] || (S.general && S.general[0]) || '') +
      '</span></p>' +
      '<div class="vid-keep">' +
      vidBlock(lvl) +
      '</div>' +
      '<div class="w-actions">' +
      actions +
      '</div>' +
      '<div class="w-links"><button data-act="w-back">Back</button><button data-act="w-info">How to</button><button data-act="w-skip" aria-label="Skip exercise">Skip</button><button data-act="w-finish-ask" aria-label="Finish workout">Finish</button></div></div>';
  } else if (W.phase === 'rest') {
    const n = ro.next;
    let nextName = 'Rest',
      nextMeta = '',
      nextVid = '';
    if (n >= 0) {
      const ns = W.steps[n],
        nl = W.logged[ns.slot].level,
        nt = W.logged[ns.slot].targets[ns.set - 1];
      nextName = nl.name;
      nextMeta =
        'Set ' +
        ns.set +
        ' of 3 · target ' +
        amountText(nl.kind, nt) +
        (nl.perSide ? ' per side' : '');
      nextVid = vidBlock(nl);
    }
    const rrem = ro.remaining;
    body =
      topFor(subTime(fmtClock(rrem), 100 * (1 - rrem / ro.total))) +
      '<div class="w-body"><div class="w-title"><p class="w-group">Rest · Up next</p><h1 class="w-name">' +
      esc(nextName) +
      '</h1></div><div class="w-hero"><span class="num" id="restTime">' +
      fmtClock(rrem) +
      '</span></div><p class="w-cue"><span>' +
      esc(nextMeta) +
      '</span></p><div class="vid-keep">' +
      nextVid +
      '</div><div class="w-actions">' +
      pauseBtn() +
      '<button class="btn ghost" data-act="w-rest-add">+ 15 s</button><button class="btn tape" data-act="w-rest-skip">Skip</button></div>' +
      '<div class="w-links"><button data-act="w-back">Back</button><button data-act="w-finish-ask" aria-label="Finish workout">Finish</button></div></div>';
  } else if (W.phase === 'summary') {
    const r = summary,
      mins = Math.max(1, Math.round(r.durationSec / 60));
    const rows = SLOT_ORDER.filter((k) => {
      return r.entries[k];
    })
      .map((k) => {
        const e = r.entries[k];
        return (
          '<div class="res"><span>' +
          esc(e.name) +
          '</span><span class="r">' +
          esc(sessionSummaryText(e)) +
          '</span></div>'
        );
      })
      .join('');
    const ups = r.promotions
      .map((p) => {
        return (
          '<div class="up-banner">Level up: ' +
          esc(p.from) +
          ' → ' +
          esc(p.to) +
          '. Next time, start at 3 × 5.</div>'
        );
      })
      .join('');
    body =
      top('', 100) +
      '<div class="w-body scrolls"><div class="w-title"><h1 class="w-name">Workout complete</h1></div><p class="w-sub">' +
      mins +
      ' min · ' +
      countText(Object.keys(r.entries).length, 'exercise') +
      '</p>' +
      ups +
      '<div style="margin-top:14px;border-top:2px solid var(--ink)">' +
      (rows || '<p class="empty">No sets logged.</p>') +
      '</div>' +
      '<div style="margin-top:auto;padding-top:22px"><button class="btn tape" data-act="w-close">Close</button></div></div>';
  }
  // WHY: the video iframe is kept between renders when the video is the same, so it does not reload on
  // every tap.
  const oldK = ov.querySelector('.vid-keep'),
    oldBody = ov.querySelector('.w-body');
  const key = W.phase + ':' + W.i + ':' + (W.side || 0),
    scr = oldBody && oldBody.scrollTop;
  const tmp = document.createElement('div');
  tmp.innerHTML =
    '<div class="overlay" role="region" aria-label="Workout in progress">' + body + '</div>';
  const newK = tmp.querySelector('.vid-keep'),
    oF = oldK && oldK.querySelector('iframe'),
    nF = newK && newK.querySelector('iframe');
  if (
    oF &&
    nF &&
    oF.getAttribute('src') === nF.getAttribute('src') &&
    oldK.parentNode.className === 'w-body' &&
    newK.parentNode.className === 'w-body'
  ) {
    // WHY: moving an iframe reloads the video, so everything around it is replaced instead.
    const ob = oldK.parentNode,
      nb = newK.parentNode;
    ov.querySelector('.w-head').replaceWith(tmp.querySelector('.w-head'));
    while (ob.firstChild !== oldK) ob.removeChild(ob.firstChild);
    while (oldK.nextSibling) ob.removeChild(oldK.nextSibling);
    while (nb.firstChild !== newK) ob.insertBefore(nb.firstChild, oldK);
    while (newK.nextSibling) ob.appendChild(newK.nextSibling);
  } else {
    if (key !== lastKey) tmp.firstChild.classList.add('enter');
    ov.innerHTML = '';
    ov.appendChild(tmp.firstChild);
    const nbody = ov.querySelector('.w-body');
    if (nbody && scr && key === lastKey) nbody.scrollTop = scr;
  }
  lastKey = key;
  document.body.classList.add('no-scroll');
};
const closeWorkout = () => {
  closeSheet();
  app.dispatch({ type: 'workoutClosed' });
  stopTick();
};

// WHY: each part of the page redraws when the state it shows changes. The page under an open workout
// waits until the workout closes.
app.subscribe((s, prev) => {
  if (s.workoutView !== prev.workoutView) renderWorkout();
  if (s.sheet !== prev.sheet || (s.sheet && s.data !== prev.data) || (prev.workout && !s.workout))
    renderSheet();
  if (
    !s.workout &&
    (prev.workout ||
      s.data !== prev.data ||
      s.tab !== prev.tab ||
      s.progTab !== prev.progTab ||
      s.dayIdx !== prev.dayIdx)
  )
    render();
});

const H = {
  tab: (el) => {
    app.dispatch({ type: 'tab', tab: el.dataset.tab });
    window.scrollTo(0, 0);
  },
  start: () => {
    startWorkout();
  },
  resume: () => {
    resumeWorkout();
  },
  'discard-draft': () => {
    clearDraft();
    render();
  },
  'open-ex': (el) => {
    openSheet(el.dataset.slot, 'home', el.dataset.lvl);
  },
  'pick-day': (el) => {
    app.dispatch({ type: 'pickDay', dayIdx: +el.dataset.i });
  },
  'prog-tab': (el) => {
    app.dispatch({ type: 'progTab', progTab: el.dataset.p });
    window.scrollTo(0, 0);
  },
  'open-warm': (el) => {
    const id = el.dataset.id;
    if (warmFor(id)) app.dispatch({ type: 'sheet', sheet: { kind: 'warm', id } });
  },
  'vid-tab': (el) => {
    el.parentNode.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', b === el ? 'true' : 'false');
    });
    el.closest('.vid-wrap').querySelector('.vid-slot').innerHTML = videoHtml(
      el.dataset.key,
      el.dataset.q
    );
  },
  'warm-swap': (el) => {
    changeHistory(swapWarmup, el.dataset.base, el.dataset.alt);
    if (appState().workout) send({ type: 'warmSwap', warmup: warmupItems(appState().data) });
  },
  'sheet-close': () => {
    closeSheet();
  },
  'pick-level': (el) => {
    const slot = el.dataset.slot,
      i = +el.dataset.i;
    changeHistory(pickLevel, slot, i);
    const { workout, sheet, data } = appState();
    if (workout && sheet && sheet.ctx === 'workout') {
      const p = prescribe(data, slot);
      send({
        type: 'changeLevel',
        slot: slot,
        idx: i,
        prescription: { level: p.level, targets: p.targets },
      });
    }
  },
  'set-path': (el) => {
    changeHistory(pickPath, el.dataset.slot, el.dataset.path);
  },
  'toggle-dip': () => {
    changeHistory(toggleSetting, 'hasDip');
    toast(
      appState().data.settings.hasDip ? 'Dip added to your workout' : 'Dip left out of your workout'
    );
  },
  'toggle-bar': () => {
    changeHistory(toggleSetting, 'hasBar');
    toast(
      appState().data.settings.hasBar
        ? 'Pull-up added to your workout'
        : 'Pull-up left out of your workout'
    );
  },
  'rest-main': (el) => {
    changeHistory(adjustRest, 'restMain', +el.dataset.d);
  },
  'rest-core': (el) => {
    changeHistory(adjustRest, 'restCore', +el.dataset.d);
  },
  'copy-bk': () => {
    const ta = $('#bk');
    ta.focus();
    ta.select();
    let done = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(
          () => {
            toast('Backup copied');
          },
          () => {
            toast('Text selected, copy it manually');
          }
        );
        done = true;
      }
    } catch {
      // WHY: the clipboard is optional, and the toast below asks for a manual copy.
    }
    if (!done) toast('Text selected, copy it manually');
  },
  'import-bk': () => {
    try {
      const o = JSON.parse($('#bk').value);
      if (!o || !o.sessions || !o.levels) throw new Error('invalid format');
      const before = appState().data.sessions.length;
      changeHistory(mergeBackup, o);
      toast(countText(appState().data.sessions.length - before, 'workout') + ' imported');
    } catch {
      toast('Invalid backup. Paste the full text.');
    }
  },
  'sess-del-ask': (el) => {
    const s = appState().data.sessions.filter((x) => {
      return x.id === el.dataset.id;
    })[0];
    const promoted =
      s &&
      Object.keys(s.entries).some((k) => {
        return s.entries[k].promotedTo;
      });
    confirmBox(
      'Delete this workout?',
      'It is removed from your history and the next targets are recalculated.' +
        (promoted ? ' Level-ups it caused stay.' : '') +
        ' This cannot be undone.',
      [
        { label: 'Delete workout', act: 'sess-del-do', id: el.dataset.id },
        { label: 'Cancel', act: 'sheet-close', cls: 'ghost' },
      ]
    );
  },
  'sess-del-do': (el) => {
    changeHistory(deleteSession, el.dataset.id);
    closeSheet();
    toast('Workout deleted');
  },
  'reset-ask': () => {
    confirmBox(
      'Delete everything?',
      'Your workout history is deleted and the levels go back to the start. This cannot be undone.',
      [
        { label: 'Delete everything', act: 'reset-do' },
        { label: 'Cancel', act: 'sheet-close', cls: 'ghost' },
      ]
    );
  },
  'reset-do': () => {
    changeHistory(startOver);
    closeSheet();
    toast('Everything deleted');
  },
  bar: (el) => {
    const box = el.closest('.chart-box');
    if (!box) return;
    box.querySelectorAll('.bar').forEach((b) => {
      b.classList.remove('sel');
    });
    el.classList.add('sel');
    box.querySelector('.chart-cap').textContent = el.getAttribute('data-cap');
  },
  'w-exit': () => {
    const W = appState().workout;
    const any = Object.keys(W.logged).some((k) => {
      return W.logged[k].sets.length;
    });
    confirmBox(
      'Leave workout?',
      any
        ? 'You can save what you did or continue later where you stopped.'
        : 'You have not logged any set yet.',
      [{ label: 'Continue workout', act: 'sheet-close', cls: 'tape' }]
        .concat(any ? [{ label: 'Save and finish', act: 'w-finish', cls: 'ghost' }] : [])
        .concat([
          {
            label: any ? 'Leave and continue later' : 'Leave workout',
            act: 'w-leave',
            cls: 'ghost',
          },
          { label: 'Discard workout', act: 'w-discard', cls: 'ghost' },
        ])
    );
  },
  'w-leave': () => {
    saveDraft();
    closeWorkout();
  },
  'w-discard': () => {
    clearDraft();
    closeWorkout();
  },
  'w-finish-ask': () => {
    H['w-exit']();
  },
  'w-finish': () => {
    closeSheet();
    send({ type: 'finish' });
  },
  'w-warm-next': () => {
    send({ type: 'warmNext' });
  },
  'w-warm-skip': () => {
    send({ type: 'warmSkip' });
  },
  'w-warm-back': () => {
    send({ type: 'warmBack' });
  },
  'w-warm-timer': () => {
    prepAudio();
    send({ type: 'warmTimer' });
  },
  'w-warm-adj': (el) => {
    send({ type: 'warmAdjust', d: +el.dataset.d });
  },
  'w-begin': () => {
    send({ type: 'begin' });
  },
  'w-back': () => {
    send({ type: 'back' });
  },
  'w-hold-start': () => {
    prepAudio();
    send({ type: 'holdStart' });
  },
  'w-log': (el) => {
    send({ type: el && el.dataset && el.dataset.hit === '0' ? 'miss' : 'hit' });
  },
  'sound-test': () => {
    prepAudio();
    sounds.play('chime');
    const st = sounds.state();
    toast(
      st ? 'Sound is ' + st + '. You should hear a chime.' : 'This browser has no sound support.'
    );
  },
  'w-pause': () => {
    send({ type: 'pause' });
  },
  'w-rest-add': () => {
    send({ type: 'restAdd' });
  },
  'w-rest-skip': () => {
    send({ type: 'restSkip' });
  },
  'w-info': () => {
    const W = appState().workout;
    openSheet(W.steps[W.i].slot, 'workout');
  },
  'w-skip': () => {
    const W = appState().workout,
      slot = W.steps[W.i].slot;
    send({ type: 'skip' });
    if (appState().workout.phase !== 'summary') toast(SLOTS[slot].label + ' skipped today');
  },
  'w-close': () => {
    closeWorkout();
  },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const f = H[el.dataset.act];
  if (f) f(el, e);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && appState().sheet) closeSheet();
  if (
    (e.key === 'Enter' || e.key === ' ') &&
    e.target &&
    e.target.getAttribute &&
    e.target.getAttribute('data-act') === 'bar'
  ) {
    e.preventDefault();
    H.bar(e.target);
  }
});
// WHY: iOS only lets a tap bring the sound back after the screen locked, so every tap during a workout
// checks it.
document.addEventListener('pointerdown', () => {
  if (appState().workout) sounds.wake();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && appState().workout) {
    prepAudio();
    tick();
  }
});

(async () => {
  render();
  app.dispatch({ type: 'historyChanged', data: await historyStore.load(defaultState()) });
})();
