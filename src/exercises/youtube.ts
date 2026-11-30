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

// WHY: the player sends its events, onReady among them, only once the page says it listens.
export const PLAYER_LISTENING = JSON.stringify({ event: 'listening', id: 1, channel: 'widget' });

// WHY: the player may ignore the first tries to unload its captions while it loads, so the page
// tries often in the first 3 seconds and then every 2 seconds, up to 20 seconds.
const retries = (): number[] => {
  const out: number[] = [];
  for (let ms = 0; ms <= 20000; ms += ms < 3000 ? 600 : 2000) out.push(ms);
  return out;
};
export const CAPTION_RETRIES_MS: readonly number[] = retries();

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
