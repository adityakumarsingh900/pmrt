import { pointerWithin, type CollisionDetection, type DroppableContainer } from "@dnd-kit/core";
import type { StopPosition } from "@/core/edit-stops";
import { nearestIndex } from "@/lib/nearest-index";

/** The `data` of a day's whole row, which only finds the day under the pointer. */
export type RowData = { dayId: string; index?: undefined };
/** The `data` of a gap. The index counts the gaps as shown, with the dragged card still in its row. */
export type GapData = StopPosition;

const dataOf = ({ data }: DroppableContainer) => data.current as RowData | GapData | undefined;

/** The gap of the day under the pointer that is nearest to it. Empty when the pointer is not over a day. */
export const nearestGap: CollisionDetection = (args) => {
  const { droppableContainers, droppableRects, pointerCoordinates } = args;
  if (!pointerCoordinates) return [];

  const rows = droppableContainers.filter((container) => dataOf(container)?.index === undefined);
  const [collision] = pointerWithin({ ...args, droppableContainers: rows });
  const row = rows.find(({ id }) => id === collision?.id);
  if (!row) return [];

  const dayId = dataOf(row)?.dayId;
  const gaps = droppableContainers.flatMap((container) => {
    const data = dataOf(container);
    const rect = droppableRects.get(container.id);
    if (data?.index === undefined || data.dayId !== dayId || !rect) return [];
    return { id: container.id, centre: rect.left + rect.width / 2 };
  });
  const nearest = nearestIndex(
    pointerCoordinates.x,
    gaps.map(({ centre }) => centre),
  );
  // The gap and not the row: dnd-kit scrolls what is around the returned element, and that must include the row.
  return nearest === -1 ? [] : [{ id: gaps[nearest].id }];
};
