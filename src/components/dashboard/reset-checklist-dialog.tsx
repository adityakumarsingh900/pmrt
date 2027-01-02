import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type ResetChecklistDialogProps = {
  open: boolean;
  onKeep: () => void;
  onReset: () => void;
};

export function ResetChecklistDialog({ open, onKeep, onReset }: ResetChecklistDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onKeep}
      title="Reset the checklist?"
      footer={
        <>
          <Button variant="secondary" onClick={onKeep} data-autofocus>
            Keep list
          </Button>
          <Button variant="danger" onClick={onReset}>
            Reset
          </Button>
        </>
      }
    >
      <p>
        This clears all ticks, removes the items you added and brings back the default list. You
        can&apos;t undo this.
      </p>
    </Dialog>
  );
}
