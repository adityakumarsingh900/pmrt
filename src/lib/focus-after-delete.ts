/**
 * The card or list item that gets focus once `deletedId` is deleted: the next one, or else the
 * previous one. `undefined` when there is no other. `items` is the list before the deletion.
 */
export function focusAfterDelete(items: { id: string }[], deletedId: string): string | undefined {
  const index = items.findIndex((item) => item.id === deletedId);
  return (items[index + 1] ?? items[index - 1])?.id;
}
