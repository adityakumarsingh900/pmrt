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

export function CloseIcon() {
  return <Icon path="M4.5 4.5l7 7M11.5 4.5l-7 7" />;
}

export function UndoIcon() {
  return <Icon path="M6 3L3 6l3 3M3 6h6a4 4 0 0 1 0 8H7" />;
}
