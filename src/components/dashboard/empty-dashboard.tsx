import { ButtonLink } from "@/components/ui/button-link";
import { Panel } from "@/components/ui/panel";

export function EmptyDashboard() {
  return (
    <Panel className="px-4 py-6 text-center md:px-7 md:py-10">
      <h2 className="text-24 font-semibold">Nothing to show yet</h2>
      <p className="mx-auto mt-1.5 mb-5 max-w-110 text-16 text-ink-soft">
        Add places in the planner and your stays, travel time and days appear here.
      </p>
      <ButtonLink href="/planner">Go to the planner</ButtonLink>
    </Panel>
  );
}
