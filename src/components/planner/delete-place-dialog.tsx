import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type DeletePlaceDialogProps = {
  open: boolean;
  /** The card's saved name. */
  label: string;
  /** Such as "Saturday 16 January" or "Day 1". */
  dayName: string;
  onKeep: () => void;
  onDelete: () => void;
};

export function DeletePlaceDialog({
  open,
  label,
  dayName,
  onKeep,
  onDelete,
}: DeletePlaceDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onKeep}
      title={`Delete ${label}?`}
      footer={
        <>
          <Button variant="secondary" onClick={onKeep} data-autofocus>
            Keep place
          </Button>
          <Button variant="danger" onClick={onDelete}>
            Delete
          </Button>
        </>
      }
    >
      <p>This removes the card from {dayName}.</p>
    </Dialog>
  );
}
