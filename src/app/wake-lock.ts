interface Sentinel {
  readonly release: () => Promise<unknown>;
  readonly addEventListener?: (type: 'release', listener: () => void) => void;
}
export interface WakeLockApi {
  readonly request: (type: 'screen') => Promise<Sentinel>;
}
export interface WakeLock {
  readonly acquire: () => void;
  readonly release: () => void;
}

const ignore = (): void => undefined;

// WHY: keeping the screen on during a workout is optional, so every failure is ignored. The lock
// is asked for often (each tap, each time the page shows), so a lock held or on its way is not
// asked for again. Safari drops the lock on its own and refuses it outside a tap, so a dropped or
// refused lock is asked for again on the next call.
export const createWakeLock = (api: WakeLockApi | undefined): WakeLock => {
  let held: Sentinel | null = null;
  let asking = false;
  let wanted = false;
  return {
    acquire: () => {
      wanted = true;
      if (held || asking || !api) return;
      asking = true;
      try {
        api.request('screen').then(
          (l) => {
            asking = false;
            // WHY: the workout ended while the browser was still answering.
            if (!wanted) {
              l.release().catch(ignore);
              return;
            }
            held = l;
            l.addEventListener?.('release', () => {
              if (held === l) held = null;
            });
          },
          () => {
            asking = false;
          }
        );
      } catch {
        // WHY: the browser refused at once, and the workout runs without it.
        asking = false;
      }
    },
    release: () => {
      wanted = false;
      try {
        held?.release().catch(ignore);
      } catch {
        // WHY: the lock is already gone.
      }
      held = null;
    },
  };
};
