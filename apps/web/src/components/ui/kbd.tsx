/** Tasti da tastiera. `keys="⌘ K"` mostra due tasti vicini. */
export function Kbd({ keys }: { keys: string }) {
  const parts = keys.split(" ").filter(Boolean);
  if (parts.length === 1) {
    return <kbd className="ui-kbd">{parts[0]}</kbd>;
  }
  return (
    <span className="ui-kbd-group">
      {parts.map((part, index) => (
        <kbd key={index} className="ui-kbd">
          {part}
        </kbd>
      ))}
    </span>
  );
}
