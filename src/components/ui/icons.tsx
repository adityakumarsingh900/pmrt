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

export function PencilIcon() {
  return <Icon path="M3 13l.7-2.9 7-7a1.5 1.5 0 0 1 2.2 2.2l-7 7zM9.5 4.3l2.2 2.2" />;
}

export function ArrowUpIcon() {
  return <Icon path="M8 12.5v-9M4.5 7L8 3.5 11.5 7" />;
}

export function ArrowDownIcon() {
  return <Icon path="M8 3.5v9M4.5 9L8 12.5 11.5 9" />;
}

export function ChevronRightIcon() {
  return <Icon path="M6 3.5L10.5 8 6 12.5" />;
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

export function CarIcon() {
  return (
    <Icon path="M2.5 11.2V8.4L4 4.9a1 1 0 0 1 .9-.6h6.2a1 1 0 0 1 .9.6l1.5 3.5v2.8zM2.5 8.2h11M4.2 11.2v1.6M11.8 11.2v1.6" />
  );
}

export function TransitIcon() {
  return (
    <Icon path="M3.2 11.8V3.9a1.2 1.2 0 0 1 1.2-1.2h7.2a1.2 1.2 0 0 1 1.2 1.2v7.9zM3.2 8h9.6M5.2 11.8v1.6M10.8 11.8v1.6" />
  );
}

export function WalkIcon() {
  return (
    <Icon path="M9.8 2.5a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM8.2 5.6v3.6l2.3 1.9.5 3.1M8.2 9.2l-1 2.4-2.2 2.6M5.2 8.6l.6-1.9 2.4-1.1 1.6 1.9 2 .6" />
  );
}

export function BikeIcon() {
  return (
    <Icon path="M6.3 11a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM14.7 11a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM3.8 11l2.2-4.5h4.2M12.2 11L9.6 3.8h1.8M4.8 4.3h2" />
  );
}
