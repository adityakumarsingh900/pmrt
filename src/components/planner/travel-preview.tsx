import { useEffect, useEffectEvent, useRef, type CSSProperties } from "react";
import type { Leg, LegTime } from "@/core/legs";
import { RouteDetails } from "./route-details";

const DELAY_MS = 200;

type TravelPreviewProps = {
  leg: Leg;
  time: LegTime;
  /** Names the anchor. */
  style: CSSProperties;
  onHide: () => void;
};

/** Mount it when the mouse enters the connector. It appears after a short delay. */
export function TravelPreview({ leg, time, style, onHide }: TravelPreviewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const hide = useEffectEvent(onHide);

  useEffect(() => {
    const timer = setTimeout(() => {
      // Never beside an open popover, also not another connector's.
      if (!document.querySelector(":popover-open")) ref.current?.showPopover();
    }, DELAY_MS);
    const onLeave = () => hide();
    // Capturing, because the row's scroll events do not bubble.
    document.addEventListener("scroll", onLeave, true);
    document.addEventListener("keydown", onLeave, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("scroll", onLeave, true);
      document.removeEventListener("keydown", onLeave, true);
    };
  }, []);

  return (
    <div
      ref={ref}
      popover="manual"
      // The connector's name already says this.
      aria-hidden
      style={style}
      className="anchored-popover pointer-events-none w-max max-w-64 rounded-card bg-card p-3 text-ink shadow-card"
    >
      <RouteDetails leg={leg} time={time} />
    </div>
  );
}
