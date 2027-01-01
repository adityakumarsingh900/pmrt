import { PlusIcon } from "@/components/ui/icons";

type AddPlaceButtonProps = {
  /** Read by screen readers, because the button shows only an icon. */
  label: string;
  onClick: () => void;
};

export function AddPlaceButton({ label, onClick }: AddPlaceButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      // On touch screens, `after` widens the 28 px circle's clickable area to 44 px.
      className="relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent-soft text-accent transition-[filter] after:absolute after:-inset-2 hover:brightness-94 active:brightness-88 pointer-fine:after:hidden"
    >
      <PlusIcon />
    </button>
  );
}
