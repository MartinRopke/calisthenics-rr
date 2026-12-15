import { Equipment, Video } from '../exercises/ui.ts';
import { Sheet, SheetClose, useText } from '../shared/ui.ts';
import type { WarmupItem } from './rr.ts';
import { warmupVideoKey } from './steps.ts';

// WHY: the sheet of one warm-up item: how much, how to do it and its video.
export const WarmupSheet = ({
  item,
  onClose,
}: {
  readonly item: WarmupItem;
  readonly onClose: () => void;
}) => {
  const text = useText();
  return (
    <Sheet label={item.name} onClose={onClose}>
      <h2>{item.name}</h2>
      <p className="muted" style={{ marginTop: 6 }}>
        {text.warmupSheet.about(item.n, item.unit)}
      </p>
      <Equipment equip={item.equip} chip />
      <h3>{text.sheet.howTo}</h3>
      <ul className="bul">
        {item.how.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      {item.q ? (
        <>
          <h3>{text.sheet.video}</h3>
          <Video videoKey={warmupVideoKey(item)} query={item.q} />
        </>
      ) : null}
      <SheetClose onClose={onClose} />
    </Sheet>
  );
};
