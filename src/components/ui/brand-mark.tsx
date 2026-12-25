import React from "react";

export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      className={`${className} shrink-0 text-[#8C3B2B]`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="20" height="20" rx="6" />
      <path d="M14 8.5 19.5 14 14 19.5 8.5 14 14 8.5Z" />
      <circle cx="14" cy="14" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
