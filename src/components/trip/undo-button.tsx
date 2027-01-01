import { BUTTON_SHAPE, CONTROL, DARKEN_ON_HOVER } from "@/components/ui/control-styles";
import { UndoIcon } from "@/components/ui/icons";
import { useTripStore } from "@/store/use-trip-store";

export const UNDO_BUTTON_ID = "undo-button";

export function UndoButton() {
  const undo = useTripStore((state) => state.undo);
  const canUndo = useTripStore((state) => state.past.length > 0);

  return (
    <button
      id={UNDO_BUTTON_ID}
      type="button"
      // Not `disabled`: that would drop keyboard focus after the last undo.
      aria-disabled={!canUndo}
      onClick={undo}
      className={`shrink-0 bg-accent-soft ${BUTTON_SHAPE} ${CONTROL} ${
        canUndo
          ? `border-accent text-accent ${DARKEN_ON_HOVER}`
          : "cursor-not-allowed border-transparent text-ink-soft"
      }`}
    >
      <UndoIcon />
      Undo
    </button>
  );
}
