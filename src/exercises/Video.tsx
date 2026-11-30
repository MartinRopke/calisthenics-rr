import { useEffect, useRef, useState } from 'react';
import { useText } from '../shared/index.ts';
import { ytUrl } from './catalog.ts';
import type { Level } from './catalog.ts';
import { VIDEOS } from './videos.ts';
import { YT_ORIGIN, isPlayerReady, videoCommand, videoWatchUrl, videoEmbedUrl } from './youtube.ts';

type Clip = Readonly<{ id: string; t: string; c: string }>;
const videos: Readonly<Record<string, Clip | undefined>> = VIDEOS;

// WHY: cc_load_policy=0 in the URL is only a default, so after the player loads (and again when it
// reports ready) it is told, for a while, to unload its captions module. It hands back a way to
// stop telling it, for when the player goes away.
export const muteCaptions = (frame: HTMLIFrameElement): (() => void) => {
  const send = () => {
    const w = frame.contentWindow;
    if (!w) return;
    w.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT_ORIGIN);
    w.postMessage(videoCommand('unloadModule', ['captions']), YT_ORIGIN);
  };
  const timers: ReturnType<typeof setTimeout>[] = [];
  for (let ms = 0; ms <= 20000; ms += ms < 3000 ? 600 : 2000) timers.push(setTimeout(send, ms));
  return () => {
    timers.forEach(clearTimeout);
  };
};

const Player = ({ clip }: { readonly clip: Clip }) => {
  const words = useText().video;
  const frame = useRef<HTMLIFrameElement>(null);
  const stops = useRef<(() => void)[]>([]);
  const [loaded, setLoaded] = useState(false);
  const mute = () => {
    if (frame.current) stops.current.push(muteCaptions(frame.current));
  };
  // WHY: the player reports onReady once, and later messages are ignored.
  useEffect(() => {
    let ready = false;
    const all = stops.current;
    const onMessage = (e: MessageEvent) => {
      const player = frame.current;
      if (ready || !player || e.origin !== YT_ORIGIN || e.source !== player.contentWindow) return;
      if (!isPlayerReady(e.data)) return;
      ready = true;
      all.push(muteCaptions(player));
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      all.forEach((stop) => {
        stop();
      });
    };
  }, []);
  return (
    <div className="vid-box">
      <div className="vid">
        <iframe
          ref={frame}
          src={videoEmbedUrl(clip.id)}
          title={clip.t}
          loading="lazy"
          className={loaded ? 'ok' : undefined}
          onLoad={() => {
            setLoaded(true);
            mute();
          }}
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        ></iframe>
        <a className="vid-fallback" href={videoWatchUrl(clip.id)} target="_blank" rel="noopener">
          {words.fallback}
        </a>
      </div>
      <p className="vid-cap">{words.caption(clip.t, clip.c)}</p>
    </div>
  );
};

// WHY: the box loads the player of the video kept under this key, or offers a YouTube search when
// there is none.
export const Video = ({
  videoKey,
  query,
}: {
  readonly videoKey: string;
  readonly query: string;
}) => {
  const words = useText().video;
  const clip = videos[videoKey];
  if (!clip)
    return (
      <a className="vid-link" href={ytUrl(query)} target="_blank" rel="noopener">
        {words.search}
      </a>
    );
  return <Player key={videoKey} clip={clip} />;
};

// WHY: a level done on home equipment shows one video per setup. The standard setup uses the
// level's own video, and a setup without a video of its own searches YouTube for it at home.
export const VideoChoice = ({ level }: { readonly level: Level }) => {
  const words = useText().video;
  const standard = { label: level.std, videoKey: level.id, query: level.q + ' tutorial' };
  const choices = [
    standard,
    ...level.setup.map((o) => ({
      label: o.label,
      videoKey: o.k ?? '',
      query: level.q + ' ' + (o.q ?? 'at home'),
    })),
  ];
  const [picked, setPicked] = useState(0);
  const shown = choices[picked] ?? standard;
  return (
    <div className="vid-wrap">
      {level.setup.length ? (
        <div className="pathsel" role="group" aria-label={words.options}>
          {choices.map((c, i) => (
            <button
              key={c.label}
              aria-pressed={i === picked}
              onClick={() => {
                setPicked(i);
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="vid-slot">
        <Video key={shown.videoKey + shown.query} videoKey={shown.videoKey} query={shown.query} />
      </div>
    </div>
  );
};
