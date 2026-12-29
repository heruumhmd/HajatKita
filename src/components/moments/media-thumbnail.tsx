"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Film, Image as ImageIcon } from "lucide-react";
import type { MediaType } from "@/lib/moments-constants";

interface MediaThumbnailProps {
  src: string;
  alt: string;
  mediaType: MediaType;
  sizes: string;
  className?: string;
}

export function MediaThumbnail({
  src,
  alt,
  mediaType,
  sizes,
  className = "object-cover",
}: MediaThumbnailProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div className="flex flex-col items-center justify-center gap-1.5 text-[#57534E] px-2 text-center">
        {mediaType === "video" ? (
          <Film className="w-6 h-6" aria-hidden="true" />
        ) : (
          <ImageIcon className="w-6 h-6" aria-hidden="true" />
        )}
        <span className="text-[11px] font-semibold uppercase tracking-wider">
          {mediaType === "video" ? "Video" : "Foto tersimpan"}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      sizes={sizes}
      className={className}
      onError={() => setHasError(true)}
    />
  );
}
