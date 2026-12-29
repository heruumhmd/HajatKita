"use client";

import React, { useEffect, useState } from "react";
import { formatRetroDateStamp } from "@/lib/camera-filters";

interface LiveClockBadgeProps {
  positionClass: string;
}

export const LiveClockBadge = React.memo(function LiveClockBadge({
  positionClass,
}: LiveClockBadgeProps) {
  const [stamp, setStamp] = useState(() => formatRetroDateStamp());

  useEffect(() => {
    setStamp(formatRetroDateStamp());
    const id = window.setInterval(() => {
      setStamp(formatRetroDateStamp());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span
      className={`pointer-events-none absolute right-3 font-mono text-xs sm:text-sm font-bold text-[#FFB46A] tracking-wider ${positionClass}`}
      style={{
        textShadow: "0 1px 4px rgba(0,0,0,0.88), 0 0 8px rgba(255,102,24,0.85)",
      }}
      aria-hidden="true"
    >
      {stamp}
    </span>
  );
});
