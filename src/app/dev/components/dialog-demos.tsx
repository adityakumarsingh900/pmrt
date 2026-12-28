"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";

export function DialogDemos() {
  return (
    <div className="flex flex-wrap gap-6">
      <ConfirmDemo />
      <FormDemo />
      <LongDemo />
      <RemovedDemo />
    </div>
  );
}

/** Counts `onClose` calls, so a test can tell one call from two. */
function useDialogDemo() {
  const [open, setOpen] = useState(false);
  const [closes, setCloses] = useState(0);
  return {
    open,
    closes,
    show: () => setOpen(true),
    close: () => {
      setOpen(false);
      setCloses((value) => value + 1);
    },
  };
}

function ConfirmDemo() {
  const { open, closes, show, close } = useDialogDemo();

  return (
    <div role="group" aria-label="Confirmation demo">
      <Button onClick={show}>Open confirmation</Button>
      <p>Closes: {closes}</p>
      <Dialog
        open={open}
        onClose={close}
        title="Delete this stop?"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button variant="danger" onClick={close}>
              Delete
            </Button>
          </>
        }
      >
        <p>Old Harbour will be removed from day 2.</p>
      </Dialog>
    </div>
  );
}

function FormDemo() {
  const { open, closes, show, close } = useDialogDemo();
  const formId = useId();

  return (
    <div role="group" aria-label="Form demo">
      <Button onClick={show}>Open form</Button>
      <p>Closes: {closes}</p>
      <Dialog
        open={open}
        onClose={close}
        title="Add a stop"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form={formId}>
              Add
            </Button>
          </>
        }
      >
        <form
          id={formId}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            close();
          }}
        >
          <TextField label="Note" hint="Optional." />
          <TextField label="Place" data-autofocus />
        </form>
      </Dialog>
    </div>
  );
}

function LongDemo() {
  const { open, closes, show, close } = useDialogDemo();

  return (
    <div role="group" aria-label="Long content demo">
      <Button onClick={show}>Open long content</Button>
      <p>Closes: {closes}</p>
      <Dialog
        open={open}
        onClose={close}
        title="Long content with a title that wraps onto more than one line"
        footer={<Button onClick={close}>Done</Button>}
      >
        <ol className="flex flex-col gap-4">
          {Array.from({ length: 40 }, (_, index) => (
            <li key={index}>Line {index + 1} of 40</li>
          ))}
        </ol>
      </Dialog>
    </div>
  );
}

/** Takes the whole pop-up off the page, instead of setting `open` to false. */
function RemovedDemo() {
  const { open, closes, show, close } = useDialogDemo();

  return (
    <div role="group" aria-label="Removed demo">
      <Button onClick={show}>Open removable</Button>
      <p>Closes: {closes}</p>
      {open && (
        <Dialog open onClose={close} title="Removed while open">
          <Button onClick={close}>Remove this pop-up</Button>
        </Dialog>
      )}
    </div>
  );
}
