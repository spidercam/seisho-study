export function FuriganaSelect({
  showFurigana,
  unknownOnly,
  onToggleFurigana,
  onUnknownOnly,
}: {
  showFurigana: boolean;
  unknownOnly: boolean;
  onToggleFurigana: () => void;
  onUnknownOnly: () => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 px-1 py-2 text-sm">
      Furigana readings
      <select
        className="rounded-lg border bg-card px-2 py-1.5 text-xs"
        value={!showFurigana ? "none" : unknownOnly ? "unknown" : "all"}
        onChange={(e) => {
          const mode = e.target.value;
          if ((mode !== "none") !== showFurigana) onToggleFurigana();
          if (mode !== "none" && (mode === "unknown") !== unknownOnly)
            onUnknownOnly();
        }}
      >
        <option value="all">All</option>
        <option value="unknown">Unknown words only</option>
        <option value="none">None</option>
      </select>
    </label>
  );
}
