import type { ReactNode } from 'react';
import { useText } from '../shared/index.ts';
import type { Tab } from './store.ts';

// WHY: Lucide icons (ISC license), inlined to avoid external dependencies.
const ICONS: Readonly<Record<Tab, ReactNode>> = {
  today: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" />
    </>
  ),
  progress: <path d="M5 21v-6M12 21V3M19 21V9" />,
  settings: <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />,
};
const TABS: readonly Tab[] = ['today', 'progress', 'settings'];

export const TabBar = ({
  tab,
  pickTab,
}: {
  readonly tab: Tab;
  readonly pickTab: (tab: Tab) => void;
}) => {
  const words = useText().tabs;
  return (
    <nav className="tabbar" aria-label={words.label}>
      {TABS.map((id) => (
        <button
          key={id}
          className="tab"
          aria-current={tab === id ? 'page' : undefined}
          onClick={() => {
            pickTab(id);
          }}
        >
          <svg
            className="tab-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {ICONS[id]}
          </svg>
          <span>{words[id]}</span>
        </button>
      ))}
    </nav>
  );
};
