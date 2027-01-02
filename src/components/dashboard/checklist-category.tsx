"use client";

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import { TextField } from "@/components/ui/text-field";
import type { ChecklistItem } from "@/core/trip";
import { focusAfterDelete } from "@/lib/focus-after-delete";
import { useTripStore } from "@/store/use-trip-store";

type ChecklistCategoryProps = {
  category: string;
  items: ChecklistItem[];
  /** Shows the field for a new item in place of the "Add item" button. */
  isAdding: boolean;
  onStartAdding: () => void;
  onStopAdding: () => void;
};

const checkboxId = (itemId: string) => `checklist-item-${itemId}`;

const focusElement = (elementId: string) => document.getElementById(elementId)?.focus();

export function ChecklistCategory({
  category,
  items,
  isAdding,
  onStartAdding,
  onStopAdding,
}: ChecklistCategoryProps) {
  const removeChecklistItem = useTripStore((state) => state.removeChecklistItem);
  // On the "Add item" button or the field, whichever is shown.
  const addId = useId();

  function removeItem(itemId: string) {
    const nextItemId = focusAfterDelete(items, itemId);
    // The item must be gone before focus moves.
    flushSync(() => removeChecklistItem(itemId));
    focusElement(nextItemId ? checkboxId(nextItemId) : addId);
  }

  function stopAdding() {
    // The button must be back before it can get focus.
    flushSync(onStopAdding);
    focusElement(addId);
  }

  return (
    <fieldset
      className={`min-w-0 wrap-anywhere print:break-inside-avoid ${items.length === 0 ? "print:hidden" : ""}`}
    >
      <legend className="text-14 text-ink-soft">{category}</legend>
      {items.map((item) => (
        <ChecklistRow key={item.id} item={item} onRemove={() => removeItem(item.id)} />
      ))}
      {isAdding ? (
        <AddItemForm fieldId={addId} category={category} onClose={stopAdding} />
      ) : (
        <Button
          id={addId}
          variant="ghost"
          aria-label={`Add item to ${category}`}
          onClick={onStartAdding}
          // Lines the icon up with the checkboxes.
          className="-ml-3.75"
        >
          <PlusIcon />
          Add item
        </Button>
      )}
    </fieldset>
  );
}

function ChecklistRow({ item, onRemove }: { item: ChecklistItem; onRemove: () => void }) {
  const setItemDone = useTripStore((state) => state.setItemDone);

  return (
    <div className="group flex items-center gap-1">
      <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1 text-16 print:min-h-0 print:gap-2 print:py-0.5 print:text-14">
        <input
          id={checkboxId(item.id)}
          type="checkbox"
          checked={item.done}
          onChange={(event) => setItemDone(item.id, event.target.checked)}
          // Browsers can leave out the fill on paper, and the white tick with it.
          className="size-5 shrink-0 cursor-pointer accent-accent print:size-4 print:[print-color-adjust:exact]"
        />
        <span className="min-w-0">{item.label}</span>
      </label>
      {/* With a mouse, shown only on hover or focus. Transparent and not `hidden`, so Tab still
          reaches it. While it cannot be seen, a tap does not remove the item. */}
      <div className="flex shrink-0 pointer-fine:not-group-hover:not-group-has-focus-visible:pointer-events-none pointer-fine:not-group-hover:not-group-has-focus-visible:opacity-0">
        <IconButton label={`Remove ${item.label}`} onClick={onRemove}>
          <TrashIcon />
        </IconButton>
      </div>
    </div>
  );
}

type AddItemFormProps = { fieldId: string; category: string; onClose: () => void };

/** Stays open after adding, for the next item. */
function AddItemForm({ fieldId, category, onClose }: AddItemFormProps) {
  const addChecklistItem = useTripStore((state) => state.addChecklistItem);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string>();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (label.trim()) {
      addChecklistItem({ category, label });
      setLabel("");
    } else {
      // On the page before focus moves, so screen readers read the error with the field.
      flushSync(() => setError("Enter an item"));
    }
    focusElement(fieldId);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // While composing, Escape belongs to the input method. Browsers do not submit on Enter then.
    if (event.key === "Escape" && !event.nativeEvent.isComposing) onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="mt-1 flex flex-col gap-2 print:hidden">
      <TextField
        id={fieldId}
        label="New item"
        value={label}
        error={error}
        onChange={(event) => {
          setLabel(event.target.value);
          setError(undefined);
        }}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        autoFocus
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary">
          Add
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
