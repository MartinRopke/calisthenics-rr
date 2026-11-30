import { SLOTS, LADDERS, ladderOf, currentLevel } from '../exercises/index.ts';
import { prescribe } from '../progression/index.ts';
import { PAIRS, CORE, SLOT_ORDER, isActive, warmupItems, scheduleHint } from '../programs/index.ts';
import { weeklyCounts, projectWorkouts } from '../history/index.ts';

// WHY: Lucide "dumbbell" icon (ISC license), inlined to avoid external dependencies.
export const ICON_EQUIP =
  '<svg class="ico" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.4 14.4 9.6 9.6"/><path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z"/><path d="m21.5 21.5-1.4-1.4"/><path d="M3.9 3.9 2.5 2.5"/><path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z"/></svg>';
export const videoEmbedUrl = (id) => {
  return (
    'https://www.youtube-nocookie.com/embed/' +
    id +
    '?rel=0&playsinline=1&modestbranding=1&cc_load_policy=0&iv_load_policy=3&hl=en&enablejsapi=1'
  );
};

// WHY: cc_load_policy=0 is only a default, and YouTube still shows captions when the browser or account
// has them on, so the player is told to unload its captions module.
export const videoCommand = (func, args) => {
  return JSON.stringify({ event: 'command', func: func, args: args, id: 1, channel: 'widget' });
};

export const videoWatchUrl = (id) => {
  return 'https://www.youtube.com/watch?v=' + id;
};

export const esc = (s) => {
  return String(s).replace(/[&<>"']/g, (c) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

const targetText = (targets) => {
  return targets.every((t) => t === targets[0]) ? '3 × ' + targets[0] : targets.join(' · ');
};

// WHY: a count reads "1 exercise" but "2 exercises".
export const countText = (n, word) => {
  return n + ' ' + (n === 1 ? word : word + 's');
};

// WHY: holds count seconds, every other level counts reps.
export const amountText = (kind, n) => {
  return kind === 'hold' ? n + ' s' : countText(n, 'rep');
};

const changeHtml = (level, it) => {
  if (!it.change || !it.prev) return { tag: '', was: '' };
  if (it.change === 'level')
    return {
      tag: '<span class="chg">New level</span>',
      was: '<div class="chg-was">was: ' + esc(it.prev.name) + '</div>',
    };
  const d = it.targets[0] - it.prev.targets[0];
  const text = d > 0 ? '+' + amountText(level.kind, d) : 'Changed';
  return {
    tag: '<span class="chg">' + text + '</span>',
    was: '<div class="chg-was">was ' + targetText(it.prev.targets) + '</div>',
  };
};

export const targetHtml = (level, targets) => {
  const same = targets.every((t) => {
    return t === targets[0];
  });
  let u = level.kind === 'hold' ? 's' : level.perSide ? 'per side' : 'reps';
  if (level.kind === 'hold' && level.perSide) u = 's per side';
  return same
    ? '3 × ' + targets[0] + '<small>' + u + '</small>'
    : targets.join(' · ') + '<small>' + u + '</small>';
};
export const levelText = (state, slot) => {
  return 'Level ' + (state.levels[slot].idx + 1) + ' of ' + ladderOf(state, slot).length;
};
export const metaLine = (state, S, lvl, slot) => {
  const parts = [];
  if (S.label.toLowerCase() !== lvl.name.toLowerCase()) parts.push(S.label);
  parts.push(levelText(state, slot));
  return parts.join(' · ');
};
export const equipHtml = (lvl) => {
  return lvl.equip
    ? '<div class="ex-equip">' + ICON_EQUIP + ' Needs: ' + esc(lvl.equip) + '</div>'
    : '';
};
export const levelBarsHtml = (state, slot) => {
  const lad = ladderOf(state, slot),
    cur = state.levels[slot].idx;
  return (
    '<div class="level-bars" aria-hidden="true">' +
    lad
      .map((l, i) => {
        return (
          '<span class="level-bar ' + (i < cur ? 'done' : i === cur ? 'cur' : '') + '"></span>'
        );
      })
      .join('') +
    '</div>'
  );
};
// WHY: projectWorkouts never lists today, so nothing is dropped here.
export const todayProjection = (state, today) => {
  const doneToday = state.sessions
    .filter((s) => {
      return s.date === today;
    })
    .pop();
  return { doneToday: doneToday, proj: projectWorkouts(state, today, 3) };
};

export const viewToday = (state, o) => {
  const today = o.today,
    hint = scheduleHint(state.sessions, today),
    draft = o.draft;
  let dayIdx = o.dayIdx;
  const wk = weeklyCounts(state.sessions, 1, today)[0].n;
  const dateTxt = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(o.now);
  const pips = [0, 1, 2]
    .map((i) => {
      return '<span class="pip ' + (i < wk ? 'on' : '') + '"></span>';
    })
    .join('');
  const act = SLOT_ORDER.filter((s) => {
    return isActive(state, s);
  }).length;
  const exRow = (slot) => {
    const S = SLOTS[slot],
      lvl = currentLevel(state, slot);
    if (!isActive(state, slot)) {
      return (
        '<button class="ex off" data-act="open-ex" data-slot="' +
        slot +
        '"><div class="ex-top"><div><div class="ex-name">' +
        esc(S.label) +
        '</div><div class="ex-meta">Unlocks when you have the bar</div></div></div>' +
        levelBarsHtml(state, slot) +
        '</button>'
      );
    }
    const p = prescribe(state, slot);
    return (
      '<button class="ex" data-act="open-ex" data-slot="' +
      slot +
      '"><div class="ex-top"><div><div class="ex-name">' +
      esc(lvl.name) +
      '</div><div class="ex-meta">' +
      esc(metaLine(state, S, lvl, slot)) +
      '</div>' +
      equipHtml(lvl) +
      '</div><div class="ex-target num">' +
      targetHtml(lvl, p.targets) +
      '</div></div>' +
      levelBarsHtml(state, slot) +
      '</button>'
    );
  };
  const group = (title, sub, rows) => {
    return (
      '<section class="plan-grp"><div class="grp"><h3>' +
      title +
      '</h3><span class="muted small">' +
      sub +
      '</span></div><div class="ex-list">' +
      rows +
      '</div></section>'
    );
  };
  const warm = warmupItems(state);
  const warmRows = warm
    .map((it) => {
      return (
        '<button class="ex" data-act="open-warm" data-id="' +
        it.id +
        '"><div class="ex-name">' +
        esc(it.name) +
        '</div><div class="ex-meta">' +
        esc(it.n + ' ' + it.unit) +
        '</div>' +
        equipHtml(it) +
        '</button>'
      );
    })
    .join('');
  let rows = group('Warm-up', countText(warm.length, 'item'), warmRows);
  PAIRS.forEach((pair, i) => {
    rows += group(
      'Pair ' + (i + 1) + ' of 3',
      '3 sets, ' + state.settings.restMain + ' s rest',
      pair.map(exRow).join('')
    );
  });
  rows += group('Core', '3 sets, ' + state.settings.restCore + ' s rest', CORE.map(exRow).join(''));
  let cta;
  const doneToday = todayProjection(state, today).doneToday;
  const last = state.sessions[state.sessions.length - 1];
  const lastTxt = last
    ? '<p class="muted small hero-last">Last workout: ' +
      esc(
        new Intl.DateTimeFormat('en-US', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        }).format(new Date(last.date + 'T12:00:00'))
      ) +
      '</p>'
    : '';
  let statusHtml = '<p class="hero-text">' + esc(hint.text) + '</p>';
  if (draft) {
    cta =
      '<div class="btn-row"><button class="btn tape" data-act="resume">Continue workout</button><button class="btn ghost" data-act="discard-draft">Discard</button></div>';
  } else if (doneToday) {
    const dn = Object.keys(doneToday.entries).length;
    statusHtml =
      '<div class="done-card"><span class="done-ico" aria-hidden="true">✓</span><div><b>Workout done today</b><p class="muted">' +
      countText(dn, 'exercise') +
      (doneToday.durationSec
        ? ' · ' + Math.max(1, Math.round(doneToday.durationSec / 60)) + ' min'
        : '') +
      '</p></div></div>';
    cta = '<button class="btn ghost" data-act="start">Repeat workout</button>';
  } else {
    cta = '<button class="btn tape" data-act="start">Start workout</button>';
  }
  const proj = todayProjection(state, today).proj;
  if (dayIdx > proj.length) dayIdx = 0;
  const fmtDay = (iso, o) => {
    return new Intl.DateTimeFormat('en-US', o).format(new Date(iso + 'T12:00:00'));
  };
  const dayBtns =
    '<button data-act="pick-day" data-i="0" aria-pressed="' +
    (dayIdx === 0) +
    '">Today</button>' +
    proj
      .map((p, n) => {
        return (
          '<button data-act="pick-day" data-i="' +
          (n + 1) +
          '" aria-pressed="' +
          (dayIdx === n + 1) +
          '">' +
          esc(fmtDay(p.date, { weekday: 'short', day: 'numeric' })) +
          '</button>'
        );
      })
      .join('');
  const daySel = '<div class="daysel" role="group" aria-label="Choose a day">' + dayBtns + '</div>';
  let heading = doneToday ? 'Next workout' : "Today's workout",
    sub =
      'Warm-up and ' +
      countText(act, 'exercise') +
      ', in this order. Tap one for the video or to change its level.';
  if (dayIdx > 0) {
    const pd = proj[dayIdx - 1];
    const byslot = {};
    pd.items.forEach((it) => {
      byslot[it.slot] = it;
    });
    const exPrev = (slot) => {
      const it = byslot[slot];
      if (!it) return exRow(slot);
      const S = SLOTS[slot],
        lvl = ladderOf(state, slot)[it.levelIdx];
      const chg = changeHtml(lvl, it);
      return (
        '<button class="ex' +
        (it.change ? ' changed' : '') +
        '" data-act="open-ex" data-slot="' +
        slot +
        '" data-lvl="' +
        esc(it.levelId) +
        '"><div class="ex-top"><div><div class="ex-name">' +
        esc(it.name) +
        chg.tag +
        (it.promotedTo ? '<span class="up-tag">then: ' + esc(it.promotedTo) + '</span>' : '') +
        '</div><div class="ex-meta">' +
        esc(
          (S.label.toLowerCase() !== it.name.toLowerCase() ? S.label + ' · ' : '') +
            'Level ' +
            (it.levelIdx + 1) +
            ' of ' +
            ladderOf(state, slot).length
        ) +
        '</div>' +
        chg.was +
        equipHtml(lvl) +
        '</div><div class="ex-target num">' +
        targetHtml(lvl, it.targets) +
        '</div></div></button>'
      );
    };
    rows = group(
      'Warm-up',
      countText(pd.warm.length, 'item'),
      pd.warm
        .map((it) => {
          return (
            '<button class="ex" data-act="open-warm" data-id="' +
            it.id +
            '"><div class="ex-name">' +
            esc(it.name) +
            '</div><div class="ex-meta">' +
            esc(it.n + ' ' + it.unit) +
            '</div>' +
            equipHtml(it) +
            '</button>'
          );
        })
        .join('')
    );
    PAIRS.forEach((pair, n) => {
      rows += group(
        'Pair ' + (n + 1) + ' of 3',
        '3 sets, ' + state.settings.restMain + ' s rest',
        pair.map(exPrev).join('')
      );
    });
    rows += group(
      'Core',
      '3 sets, ' + state.settings.restCore + ' s rest',
      CORE.map(exPrev).join('')
    );
    heading = fmtDay(pd.date, { weekday: 'long', day: 'numeric', month: 'long' });
    sub =
      'Preview. Targets assume you hit every target in the workouts before. They change if you miss.';
  }
  return (
    '<div class="wrap"><div class="page-head head-row"><div><h1>Today</h1><p class="date">' +
    esc(dateTxt) +
    '</p></div>' +
    '<div class="week" aria-label="' +
    wk +
    ' of 3 workouts this week"><span class="pips" aria-hidden="true">' +
    pips +
    '</span><span class="muted small">' +
    wk +
    ' of 3 this week</span></div></div>' +
    '<div class="hero">' +
    statusHtml +
    cta +
    lastTxt +
    '</div>' +
    daySel +
    '<div class="plan-head"><h2>' +
    esc(heading) +
    '</h2><p class="muted small">' +
    esc(sub) +
    '</p></div>' +
    rows +
    '</div>'
  );
};
const TAB_ICONS = {
  today:
    '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  progress: '<path d="M5 21v-6M12 21V3M19 21V9"/>',
  settings: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
}; // WHY: Lucide icons (ISC license), inlined to avoid external dependencies.
export const tabbar = (tab) => {
  const t = (id, label) => {
    return (
      '<button class="tab" data-act="tab" data-tab="' +
      id +
      '"' +
      (tab === id ? ' aria-current="page"' : '') +
      '><svg class="tab-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      TAB_ICONS[id] +
      '</svg><span>' +
      label +
      '</span></button>'
    );
  };
  return (
    '<nav class="tabbar" aria-label="Sections">' +
    t('today', 'Today') +
    t('progress', 'Progress') +
    t('settings', 'Settings') +
    '</nav>'
  );
};
