"use client";

import React, { useEffect, useRef, useState } from "react";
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [src]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
    <div ref={containerRef} className="w-full h-full relative">
      {isVisible ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          loading="lazy"
          decoding="async"
          sizes={sizes}
          className={`${className} transition-opacity duration-200 ${
            isLoaded ? "opacity-100" : "opacity-0"
          }`}
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
        />
      ) : null}
    </div>
  );
}
