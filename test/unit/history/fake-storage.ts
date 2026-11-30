// WHY: fakes and fixtures shared by the history store tests: browser storage kept in memory, a
// server that records each PUT, and states built from the real defaults.
import assert from 'node:assert/strict';
import { defaultState } from '../../../src/history/index.ts';
import type { State } from '../../../src/history/index.ts';

export type Session = State['sessions'][number];

const isRecord = (x: unknown): x is Readonly<Record<string, unknown>> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
export const field = (x: unknown, key: string): unknown => (isRecord(x) ? x[key] : undefined);
export const readJson = (text: string | undefined): unknown => JSON.parse(text ?? 'null');

export const defaults = (): State => defaultState();
export const sess = (id: string, date = '2026-10-0' + id.slice(1)): Session => ({
  id,
  date,
  entries: {},
});
export const stateWith = (...sessions: Session[]): State => ({ ...defaults(), sessions });
// WHY: stored data the schemas must judge, so it is built untyped.
export const rawWith = (...sessions: unknown[]) => ({ ...defaults(), sessions });
export const ids = (state: unknown): unknown[] => {
  const sessions = field(state, 'sessions');
  assert.ok(Array.isArray(sessions));
  return sessions.map((x: unknown) => field(x, 'id'));
};

export const memoryStore = (initial: Readonly<Record<string, string>> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
  };
};

type ServerOptions = Readonly<{ file?: unknown; putOk?: boolean; hangPut?: boolean }>;
export const fakeServer = ({ file = null, putOk = true, hangPut = false }: ServerOptions = {}) => {
  const puts: unknown[] = [];
  const release: (() => void)[] = [];
  const srv = {
    file,
    puts,
    putOk,
    release,
    fetch: async (_url: string, opts: RequestInit = {}) => {
      if (opts.method === 'PUT') {
        srv.puts.push(readJson(typeof opts.body === 'string' ? opts.body : undefined));
        if (hangPut)
          await new Promise<void>((r) => {
            srv.release.push(r);
          });
        return { ok: srv.putOk };
      }
      if (srv.file === null) return { ok: false, json: () => Promise.resolve({}) };
      return { ok: true, json: () => Promise.resolve(readJson(JSON.stringify(srv.file))) };
    },
  };
  return srv;
};
export const releaseNext = (srv: ReturnType<typeof fakeServer>) => {
  const next = srv.release.shift();
  assert.ok(next);
  next();
};
