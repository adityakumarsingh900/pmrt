import { TripShell } from "@/components/trip/trip-shell";

export default function TripLayout({ children }: LayoutProps<"/">) {
  return <TripShell>{children}</TripShell>;
}
