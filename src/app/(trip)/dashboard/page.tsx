import { DashboardView } from "@/components/dashboard/dashboard-view";
import { PhotoCredits } from "@/components/photo-credits";

export default function DashboardPage() {
  return (
    <>
      <DashboardView />
      <div className="print:hidden">
        <PhotoCredits />
      </div>
    </>
  );
}
