import { useRef } from 'react';
import type { ReactNode } from 'react';
import { LADDERS, SLOTS } from '../exercises/index.ts';
import { CORE } from '../programs/index.ts';
import { adjustRest, backupText, mergeBackup, pickPath, toggleSetting } from '../history/index.ts';
import { useText } from '../shared/ui.ts';
import { useAppState } from './AppStore.tsx';
import type { History } from './store.ts';

// WHY: saving, the toast, the speaker and the confirmation sheet belong to the shell
// (src/app/shell.ts), so the screen asks it for them.
export interface SettingsShell {
  readonly change: (change: (data: History) => History) => History;
  readonly toast: (text: string) => void;
  readonly testSound: () => string | null;
  readonly askStartOver: () => void;
}
interface Props {
  readonly shell: SettingsShell;
}

const SettingRow = ({
  label,
  hint,
  children,
}: {
  readonly label: string;
  readonly hint: string;
  readonly children: ReactNode;
}) => (
  <div className="set-row">
    <div>
      <b>{label}</b>
      <p>{hint}</p>
    </div>
    {children}
  </div>
);

const Section = ({
  title,
  hint,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly children: ReactNode;
}) => (
  <>
    <h2 className="sec-title">{title}</h2>
    <p className="muted small">{hint}</p>
    {children}
  </>
);

const EquipmentSwitch = ({
  shell,
  kind,
}: Props & { readonly kind: 'hasBar' | 'hasDip' | 'hasRings' | 'hasAnchor' }) => {
  const words = useText().settings[kind];
  const on = useAppState().data.settings[kind];
  const flip = () => {
    const after = shell.change((data) => toggleSetting(data, kind));
    shell.toast(after.settings[kind] ? words.on : words.off);
  };
  return (
    <SettingRow label={words.label} hint={words.hint}>
      <button
        className="switch"
        role="switch"
        aria-checked={on}
        aria-label={words.label}
        onClick={flip}
      />
    </SettingRow>
  );
};

const RestStepper = ({ shell, kind }: Props & { readonly kind: 'restMain' | 'restCore' }) => {
  const text = useText().settings;
  const words = text[kind];
  const seconds = useAppState().data.settings[kind];
  const step = (steps: number) => {
    shell.change((data) => adjustRest(data, kind, steps));
  };
  return (
    <SettingRow label={words.label} hint={words.hint}>
      <div className="stepper">
        <button
          aria-label={words.decrease}
          onClick={() => {
            step(-1);
          }}
        >
          {text.less}
        </button>
        <span className="val num">{text.seconds(seconds)}</span>
        <button
          aria-label={words.increase}
          onClick={() => {
            step(1);
          }}
        >
          {text.more}
        </button>
      </div>
    </SettingRow>
  );
};

const SoundTest = ({ shell }: Props) => {
  const words = useText().settings.sound;
  const test = () => {
    const state = shell.testSound();
    shell.toast(state ? words.state(state) : words.none);
  };
  return (
    <SettingRow label={words.label} hint={words.hint}>
      <button className="btn small ghost" onClick={test}>
        {words.test}
      </button>
    </SettingRow>
  );
};

const CorePaths = ({ shell }: Props) => {
  const words = useText().settings.core;
  const levels = useAppState().data.levels;
  return (
    <Section title={words.title} hint={words.hint}>
      {CORE.map((slot) => (
        <div key={slot} className="set-row set-paths">
          <b>{SLOTS[slot].label}</b>
          <div className="pathsel">
            {Object.entries(LADDERS[slot].paths).map(([path, { label }]) => (
              <button
                key={path}
                aria-pressed={path === levels[slot].path}
                onClick={() => {
                  shell.change((data) => pickPath(data, slot, path));
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </Section>
  );
};

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // WHY: the clipboard is optional, and the caller asks for a manual copy.
    return false;
  }
};

const Backup = ({ shell }: Props) => {
  const words = useText().settings.backup;
  const data = useAppState().data;
  const backup = backupText(data);
  const box = useRef<HTMLTextAreaElement>(null);
  const copy = async () => {
    box.current?.focus();
    box.current?.select();
    shell.toast((await copyText(backup)) ? words.copied : words.copyByHand);
  };
  const restore = () => {
    try {
      const raw: unknown = JSON.parse(box.current?.value ?? '');
      const after = shell.change((now) => mergeBackup(now, raw));
      shell.toast(words.imported(after.sessions.length - data.sessions.length));
    } catch {
      shell.toast(words.invalid);
    }
  };
  return (
    <Section title={words.title} hint={words.hint}>
      {/* WHY: the key fills the box again with the new backup each time the history changes, as
      the old screen did, and leaves what the person typed alone until then. */}
      <textarea
        key={backup}
        ref={box}
        aria-label={words.box}
        spellCheck={false}
        defaultValue={backup}
      />
      <div className="btn-row">
        <button className="btn small ghost" onClick={() => void copy()}>
          {words.copy}
        </button>
        <button className="btn small ghost" onClick={restore}>
          {words.import}
        </button>
      </div>
    </Section>
  );
};

const StartOver = ({ shell }: Props) => {
  const words = useText().settings.startOver;
  return (
    <Section title={words.title} hint={words.hint}>
      <div className="btn-row">
        <button className="btn small ghost" onClick={shell.askStartOver}>
          {words.button}
        </button>
      </div>
    </Section>
  );
};

export const Settings = ({ shell }: Props) => {
  const text = useText().settings;
  const sync = useAppState().sync;
  return (
    <div className="wrap">
      <div className="page-head">
        <h1>{text.title}</h1>
        <p>{text.sync[sync]}</p>
      </div>
      <EquipmentSwitch shell={shell} kind="hasBar" />
      <EquipmentSwitch shell={shell} kind="hasDip" />
      <EquipmentSwitch shell={shell} kind="hasRings" />
      <EquipmentSwitch shell={shell} kind="hasAnchor" />
      <RestStepper shell={shell} kind="restMain" />
      <RestStepper shell={shell} kind="restCore" />
      <SoundTest shell={shell} />
      <CorePaths shell={shell} />
      <Backup shell={shell} />
      <StartOver shell={shell} />
    </div>
  );
};
