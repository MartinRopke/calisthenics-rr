import { createSounds, isoDate, en } from '../shared/index.ts';
import {
  SLOTS,
  VIDEOS,
  ytUrl,
  videoEmbedUrl,
  videoWatchUrl,
  isPlayerReady,
  muteCaptions,
  YT_ORIGIN,
} from '../exercises/index.ts';
import { SLOT_ORDER, WARMUP, warmupItems } from '../programs/index.ts';
import { start, readout } from '../workout/index.ts';
import {
  defaultState,
  createHistoryStore,
  swapWarmup,
  deleteSession,
  causedLevelUp,
  startOver,
  todayProjection,
} from '../history/index.ts';
import { amountText, countText, esc } from './views.js';
import { createAppStore, initialState } from './store.ts';
import { createWakeLock } from './wake-lock.ts';
import { mountScreens } from './ScreenRoot.tsx';

const historyStore = createHistoryStore();
const app = createAppStore(initialState(defaultState()));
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
historyStore.onStatus((sync) => {
  app.dispatch({ type: 'syncChanged', sync });
});

const saveDraft = () => {
  historyStore.saveDraft(appState().workout);
  app.dispatch({ type: 'draftChanged', hasDraft: true });
};
const clearDraft = () => {
  historyStore.clearDraft();
  app.dispatch({ type: 'draftChanged', hasDraft: false });
};
const loadDraft = () => {
  return historyStore.loadDraft();
};
// WHY: a draft also goes away on its own when it grows too old or another browser tab clears it,
// so the store checks again whenever Today may come into view.
const checkDraft = () => {
  app.dispatch({ type: 'draftChanged', hasDraft: Boolean(loadDraft()) });
};

const toast = (msg) => {
  const t = $('#toast');
  t.innerHTML = '<div class="toast" role="status">' + esc(msg) + '</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.innerHTML = '';
  }, 2200);
};

// WHY: the tabs are React screens (ADR 0021) that redraw themselves from the store. What they ask
// of app.js reaches them through these shells.
const settingsShell = {
  change: (change) => {
    changeHistory(change);
    return appState().data;
  },
  toast: (text) => {
    toast(text);
  },
  testSound: () => {
    prepAudio();
    sounds.play('chime');
    return sounds.state();
  },
  // WHY: the confirmation sheet is not React yet, so it reads the English dictionary directly.
  // With profiles it must take the dictionary of the profile's language.
  askStartOver: () => {
    const words = en.settings.startOver;
    confirmBox(words.ask, words.askText, [
      { label: words.confirm, act: 'reset-do' },
      { label: words.cancel, act: 'sheet-close', cls: 'ghost' },
    ]);
  },
};
const progressShell = {
  pickSection: (progTab) => {
    app.dispatch({ type: 'progTab', progTab });
    window.scrollTo(0, 0);
  },
  // WHY: the confirmation sheet is not React yet, so it reads the English dictionary directly.
  // With profiles it must take the dictionary of the profile's language.
  askDeleteSession: (id) => {
    const words = en.progress.delete;
    confirmBox(words.ask, words.askText(causedLevelUp(appState().data, id)), [
      { label: words.confirm, act: 'sess-del-do', id },
      { label: words.cancel, act: 'sheet-close', cls: 'ghost' },
    ]);
  },
};
const todayShell = {
  start: () => {
    startWorkout();
  },
  resume: () => {
    resumeWorkout();
  },
  discardDraft: () => {
    clearDraft();
  },
  pickDay: (dayIdx) => {
    app.dispatch({ type: 'pickDay', dayIdx });
  },
  openExercise: (slot, levelId) => {
    openSheet(slot, 'home', levelId);
  },
  openWarmup: (id) => {
    // WHY: a future day picked on Today shows the warm-up of that day.
    const { data, dayIdx } = appState();
    if (todayProjection(data, isoDate(), dayIdx).warmup.some((w) => w.id === id))
      app.dispatch({ type: 'sheet', sheet: { kind: 'warm', id } });
  },
};
const sheetShell = {
  change: (change) => {
    changeHistory(change);
    return appState().data;
  },
  send: (event) => {
    send(event);
  },
  close: () => {
    closeSheet();
  },
  confirm: (button) => {
    CONFIRM[button.act](button);
  },
  lockPage: (locked) => {
    document.documentElement.classList.toggle('no-scroll', locked);
    document.body.classList.toggle('no-scroll', locked);
  },
};
const shells = {
  pickTab: (tab) => {
    if (tab === 'today') checkDraft();
    app.dispatch({ type: 'tab', tab });
    window.scrollTo(0, 0);
  },
  today: todayShell,
  progress: progressShell,
  settings: settingsShell,
  sheet: sheetShell,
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
document.addEventListener(
  'load',
  (e) => {
    if (e.target && e.target.tagName === 'IFRAME' && e.target.closest('#overlay .vid'))
      muteCaptions(e.target);
  },
  true
);
// WHY: the player reports onReady once, and later messages (many position updates per second) are ignored.
const readySeen = new WeakSet();
window.addEventListener('message', (e) => {
  if (e.origin !== YT_ORIGIN || !isPlayerReady(e.data)) return;
  const frame = [...document.querySelectorAll('#overlay .vid iframe')].find(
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
const closeSheet = () => {
  app.dispatch({ type: 'sheet', sheet: null });
};
const confirmBox = (title, text, buttons) => {
  app.dispatch({ type: 'sheet', sheet: { kind: 'confirm', title, text, buttons } });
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
    checkDraft();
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
          esc(en.exercise.sets(e)) +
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

// WHY: the workout redraws when the state it shows changes. The React screens and sheets around it
// read the store themselves.
app.subscribe((s, prev) => {
  if (s.workoutView !== prev.workoutView) renderWorkout();
});

// WHY: the buttons of a confirmation sheet, which is React, name what they do here.
const CONFIRM = {
  'sheet-close': () => {
    closeSheet();
  },
  'sess-del-do': ({ id }) => {
    changeHistory(deleteSession, id);
    closeSheet();
    toast(en.progress.delete.done);
  },
  'reset-do': () => {
    changeHistory(startOver);
    closeSheet();
    toast(en.settings.startOver.done);
  },
  'w-leave': () => {
    saveDraft();
    closeWorkout();
  },
  'w-discard': () => {
    clearDraft();
    closeWorkout();
  },
  'w-finish': () => {
    closeSheet();
    send({ type: 'finish' });
  },
};

const H = {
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
  'w-finish-ask': () => {
    H['w-exit']();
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
});
// WHY: iOS only lets a tap bring the sound back after the screen locked, so every tap during a workout
// checks it.
document.addEventListener('pointerdown', () => {
  if (appState().workout) sounds.wake();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (appState().workout) {
    prepAudio();
    tick();
  } else checkDraft();
});
window.addEventListener('storage', () => {
  if (!appState().workout) checkDraft();
});

(async () => {
  mountScreens({ page: $('#app'), sheet: $('#sheet') }, app, shells);
  checkDraft();
  app.dispatch({ type: 'historyChanged', data: await historyStore.load(defaultState()) });
})();
