"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { waitForPrint } from "@/store/wait-for-print";

export function PrintButton() {
  const [waiting, setWaiting] = useState(false);
  const print = useRef<AbortController>(null);

  // Leaving the dashboard cancels the print.
  useEffect(() => () => print.current?.abort(), []);

  async function handleClick() {
    const { signal } = (print.current = new AbortController());
    setWaiting(true);
    await waitForPrint();
    // At once, because `print` stops the page until its dialog closes.
    flushSync(() => setWaiting(false));
    if (!signal.aborted) window.print();
  }

  return (
    <Button variant="secondary" loading={waiting} onClick={handleClick} className="shrink-0">
      Print / PDF
    </Button>
  );
}
