import { useText } from '../shared/index.ts';

// WHY: Lucide "dumbbell" icon (ISC license), inlined to avoid external dependencies.
const EquipmentIcon = () => (
  <svg
    className="ico"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14.4 14.4 9.6 9.6" />
    <path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z" />
    <path d="m21.5 21.5-1.4-1.4" />
    <path d="M3.9 3.9 2.5 2.5" />
    <path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z" />
  </svg>
);

// WHY: a level or warm-up item that needs equipment says so under its name. One without leaves
// `equip` empty and shows nothing. The space and the words stay one text node: split in two, the
// browser draws the line a pixel apart from the old HTML string. A sheet shows it as a chip.
export const Equipment = ({
  equip,
  chip = false,
}: {
  readonly equip?: string | undefined;
  readonly chip?: boolean;
}) => {
  const words = useText().exercise;
  if (!equip) return null;
  const content = (
    <>
      <EquipmentIcon />
      {' ' + words.needs(equip)}
    </>
  );
  return chip ? <span className="chip">{content}</span> : <div className="ex-equip">{content}</div>;
};
