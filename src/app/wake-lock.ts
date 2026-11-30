interface Sentinel {
  readonly release: () => Promise<unknown>;
}
export interface WakeLockApi {
  readonly request: (type: 'screen') => Promise<Sentinel>;
}
export interface WakeLock {
  readonly acquire: () => void;
  readonly release: () => void;
}

const ignore = (): void => undefined;

// WHY: keeping the screen on during a workout is optional, so every failure is ignored.
export const createWakeLock = (api: WakeLockApi | undefined): WakeLock => {
  let held: Sentinel | null = null;
  return {
    acquire: () => {
      try {
        api?.request('screen').then((l) => {
          held = l;
        }, ignore);
      } catch {
        // WHY: the browser refused at once, and the workout runs without it.
      }
    },
    release: () => {
      try {
        held?.release().catch(ignore);
      } catch {
        // WHY: the lock is already gone.
      }
      held = null;
    },
  };
};
