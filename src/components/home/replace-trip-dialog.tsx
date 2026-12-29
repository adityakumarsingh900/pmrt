import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type ReplaceTripDialogProps = {
  open: boolean;
  savedTitle: string;
  onKeep: () => void;
  onReplace: () => void;
};

export function ReplaceTripDialog({ open, savedTitle, onKeep, onReplace }: ReplaceTripDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onKeep}
      title="Replace your saved trip?"
      footer={
        <>
          <Button variant="secondary" onClick={onKeep}>
            Keep saved trip
          </Button>
          <Button variant="danger" onClick={onReplace}>
            Replace trip
          </Button>
        </>
      }
    >
      <p>
        Starting a new trip replaces &quot;{savedTitle}&quot; on this device. You can&apos;t undo
        this.
      </p>
    </Dialog>
  );
}
