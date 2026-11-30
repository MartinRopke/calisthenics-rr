import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { LADDERS, YT_ORIGIN, videoCommand } from '../../../src/exercises/index.ts';
import { Video, VideoChoice } from '../../../src/exercises/ui.ts';
import type { Ladder, Level, Slot } from '../../../src/exercises/index.ts';

const TITLE = 'Diamond Pushups Explained (Most People Do These Wrong)';
const UNLOAD = videoCommand('unloadModule', ['captions']);
const ladders: Readonly<Record<Slot, Ladder>> = LADDERS;
const level = (slot: Slot, id: string): Level => {
  const found = Object.values(ladders[slot].paths)
    .flatMap((path) => path.levels)
    .find((l) => l.id === id);
  if (!found) throw new Error('No level ' + id);
  return found;
};
const ROW = level('row', 'row.inc');

// WHY: jsdom loads no page in a frame, so the test fires the load itself and watches what the
// player window is told.
const player = () => {
  const frame = screen.getByTitle<HTMLIFrameElement>(TITLE);
  const win = frame.contentWindow;
  if (!win) throw new Error('The player frame has no window');
  return { frame, post: vi.spyOn(win, 'postMessage'), win };
};
const unloads = (post: ReturnType<typeof player>['post']) =>
  post.mock.calls.filter(([msg]) => msg === UNLOAD).length;

afterEach(() => {
  vi.useRealTimers();
});

describe('the video box', () => {
  it('names the video and its channel under the player', () => {
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    expect(screen.getByText(TITLE + ' · Colossus Fitness')).toBeInTheDocument();
  });

  it('offers to open the video on YouTube in case the player does not load', () => {
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    expect(
      screen.getByRole('link', { name: 'Video not loading? Open on YouTube' })
    ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=l02EZAm-qn0');
  });

  it('offers a YouTube search when there is no video', () => {
    render(<Video videoKey="none" query="Plank tutorial" />);
    expect(screen.getByRole('link', { name: 'Search for a video on YouTube' })).toHaveAttribute(
      'href',
      'https://www.youtube.com/results?search_query=Plank%20tutorial'
    );
  });

  it('marks the player as loaded, which hides the YouTube link', () => {
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    fireEvent.load(screen.getByTitle(TITLE));
    expect(screen.getByTitle(TITLE)).toHaveClass('ok');
  });

  it('tells the player to unload its captions once it loads', () => {
    vi.useFakeTimers();
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    const { frame, post } = player();
    fireEvent.load(frame);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(post).toHaveBeenCalledWith(UNLOAD, YT_ORIGIN);
  });

  it('tells the player again when it reports ready', () => {
    vi.useFakeTimers();
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    const { post, win } = player();
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({ event: 'onReady' }),
          origin: YT_ORIGIN,
          source: win,
        })
      );
      vi.advanceTimersByTime(0);
    });
    expect(unloads(post)).toBe(1);
  });

  it('ignores a ready report from another origin', () => {
    vi.useFakeTimers();
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    const { post, win } = player();
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          data: JSON.stringify({ event: 'onReady' }),
          origin: 'https://example.com',
          source: win,
        })
      );
      vi.advanceTimersByTime(0);
    });
    expect(unloads(post)).toBe(0);
  });

  it('keeps telling the player for a while, since it may ignore the first tries', () => {
    vi.useFakeTimers();
    render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    const { frame, post } = player();
    fireEvent.load(frame);
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(unloads(post)).toBe(14);
  });

  it('stops telling the player once the box is gone', () => {
    vi.useFakeTimers();
    const { unmount } = render(<Video videoKey="pushup.dia" query="Diamond push-up tutorial" />);
    const { frame, post } = player();
    fireEvent.load(frame);
    unmount();
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(unloads(post)).toBe(0);
  });
});

describe('the video of a level with home setups', () => {
  const options = () => screen.getByRole('group', { name: 'Equipment options' });

  it('starts on the standard setup', () => {
    render(<VideoChoice level={ROW} />);
    expect(within(options()).getByRole('button', { name: 'Low bar or rings' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('shows the video of the setup picked', async () => {
    const user = userEvent.setup();
    render(<VideoChoice level={ROW} />);
    await user.click(within(options()).getByRole('button', { name: 'Table' }));
    expect(
      screen.getByTitle('Inverted row at home, no gym, no equipment, just a table.')
    ).toBeInTheDocument();
  });

  it('marks the setup picked', async () => {
    const user = userEvent.setup();
    render(<VideoChoice level={ROW} />);
    await user.click(within(options()).getByRole('button', { name: 'Table' }));
    expect(within(options()).getByRole('button', { name: 'Low bar or rings' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('searches YouTube for a setup with no video of its own', async () => {
    const user = userEvent.setup();
    render(<VideoChoice level={level('dip', 'dip.neg')} />);
    await user.click(within(options()).getByRole('button', { name: 'Two chairs' }));
    expect(screen.getByRole('link', { name: 'Search for a video on YouTube' })).toHaveAttribute(
      'href',
      expect.stringContaining('two%20chairs')
    );
  });

  it('offers no setups for a level without them', () => {
    render(<VideoChoice level={level('pushup', 'pushup.vert')} />);
    expect(screen.queryByRole('group', { name: 'Equipment options' })).not.toBeInTheDocument();
  });
});
