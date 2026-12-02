"use client";

import { useLinkStatus } from "next/link";

// A visual cue only, attached to a real pending transition. Never delay navigation.
export function PendingCue({ pending }: { pending: boolean }) {
  return <span className="jk-motion-pending" data-pending={pending ? "true" : "false"} aria-hidden="true"><i/></span>;
}

export function LinkPendingCue() {
  const { pending } = useLinkStatus();
  return <PendingCue pending={pending}/>;
}
