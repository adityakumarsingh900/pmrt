function Icon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export function PlusIcon() {
  return <Icon path="M8 3.5v9M3.5 8h9" />;
}

export function MinusIcon() {
  return <Icon path="M3.5 8h9" />;
}

export function CheckIcon() {
  return <Icon path="M3.5 8.5l3 3 6-6.5" />;
}

export function CloseIcon() {
  return <Icon path="M4.5 4.5l7 7M11.5 4.5l-7 7" />;
}

export function TrashIcon() {
  return (
    <Icon path="M3 4.5h10M6.3 4.5V2.8h3.4v1.7M4.3 4.5l.6 8.7h6.2l.6-8.7M6.8 7.2v3.3M9.2 7.2v3.3" />
  );
}

export function UndoIcon() {
  return <Icon path="M6 3L3 6l3 3M3 6h6a4 4 0 0 1 0 8H7" />;
}

export function BedIcon() {
  return <Icon path="M2 13V4M2 11h12v2M14 11V9a2 2 0 0 0-2-2H6v4" />;
}

export function PinIcon() {
  return (
    <Icon path="M8 14.2S3.3 10.4 3.3 6.6a4.7 4.7 0 0 1 9.4 0C12.7 10.4 8 14.2 8 14.2zM9.4 6.6a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 0 1 2.8 0z" />
  );
}
