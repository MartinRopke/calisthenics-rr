import { createContext, use, useState } from 'react';
import { useText } from '../shared/ui.ts';
import { ytUrl } from './catalog.ts';
import type { Level } from './catalog.ts';
import { VIDEOS } from './videos.ts';
import { videoWatchUrl, videoEmbedUrl } from './youtube.ts';

type Clip = Readonly<{ id: string; t: string; c: string }>;
const videos: Readonly<Record<string, Clip | undefined>> = VIDEOS;

// WHY: the shell's hook that keeps the captions of a player off, since a timer or a browser listener
// is a hook of the shell (.claude/rules/react.md). Each player calls it, so each keeps its own
// timers and listener, and it hands back what the player calls with its frame each time the frame
// loads. Without the shell, as in a test of the box alone, it does nothing.
export type CaptionsHook = () => (frame: HTMLIFrameElement) => void;
const noCaptions: CaptionsHook = () => () => undefined;
export const PlayerCaptions = createContext<CaptionsHook>(noCaptions);

const Player = ({ clip }: { readonly clip: Clip }) => {
  const words = useText().video;
  const useCaptions = use(PlayerCaptions);
  const loadedCaptions = useCaptions();
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="vid-box">
      <div className="vid">
        <iframe
          src={videoEmbedUrl(clip.id)}
          title={clip.t}
          loading="lazy"
          className={loaded ? 'ok' : undefined}
          onLoad={(e) => {
            setLoaded(true);
            loadedCaptions(e.currentTarget);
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
