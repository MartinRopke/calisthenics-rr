import type { ReactNode } from 'react';
import { useText } from './Text.tsx';

// WHY: a bottom sheet over the screen. Tapping the dimmed screen behind it closes it. The backdrop
// is only a larger target for the same action as the sheet's own Close button (and Escape, which
// the app shell handles), so it has no role of its own.
export const Sheet = ({
  label,
  onClose,
  children,
}: {
  readonly label: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}) => (
  <>
    <div className="sheet-bg" role="presentation" onClick={onClose}></div>
    <div className="sheet" role="dialog" aria-modal="true" aria-label={label}>
      <div className="grab"></div>
      {children}
    </div>
  </>
);

export const SheetClose = ({ onClose }: { readonly onClose: () => void }) => {
  const words = useText().sheet;
  return (
    <div className="btn-row" style={{ marginTop: 22 }}>
      <button className="btn ghost" onClick={onClose}>
        {words.close}
      </button>
    </div>
  );
};
