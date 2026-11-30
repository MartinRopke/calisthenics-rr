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

// WHY: a count reads "1 exercise" but "2 exercises".
export const countText = (n, word) => {
  return n + ' ' + (n === 1 ? word : word + 's');
};

// WHY: holds count seconds, every other level counts reps.
export const amountText = (kind, n) => {
  return kind === 'hold' ? n + ' s' : countText(n, 'rep');
};
