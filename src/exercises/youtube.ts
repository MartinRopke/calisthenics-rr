// WHY: the player is embedded from the no-cookie domain, and it answers from there.
export const YT_ORIGIN = 'https://www.youtube-nocookie.com';

export const videoEmbedUrl = (id: string): string =>
  YT_ORIGIN +
  '/embed/' +
  id +
  '?rel=0&playsinline=1&modestbranding=1&cc_load_policy=0&iv_load_policy=3&hl=en&enablejsapi=1';

export const videoWatchUrl = (id: string): string => 'https://www.youtube.com/watch?v=' + id;

// WHY: cc_load_policy=0 is only a default, and YouTube still shows captions when the browser or
// account has them on, so the player is told to unload its captions module.
export const videoCommand = (func: string, args: readonly unknown[]): string =>
  JSON.stringify({ event: 'command', func, args, id: 1, channel: 'widget' });

// WHY: the player reports onReady once, among many position updates per second, which are ignored.
export const isPlayerReady = (data: unknown): boolean => {
  if (typeof data !== 'string') return false;
  try {
    const msg: unknown = JSON.parse(data);
    return typeof msg === 'object' && msg !== null && 'event' in msg && msg.event === 'onReady';
  } catch {
    return false;
  }
};
