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
