"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Heart, MapPin } from "lucide-react";
import { useWedding } from "@/context/wedding-context";

export function CountdownCard() {
  const { wedding } = useWedding();
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    if (!wedding.weddingDate) {
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      return;
    }

    const dateStr = wedding.weddingDate.trim();
    const target = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`).getTime();
    if (Number.isNaN(target)) {
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      return;
    }

    const updateCountdown = () => {
      const now = Date.now();
      const difference = target - now;

      if (difference > 0) {
        setTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        });
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    };

    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [wedding.weddingDate]);

  const parsedWeddingDate = wedding.weddingDate
    ? new Date(
        wedding.weddingDate.includes("T")
          ? wedding.weddingDate
          : `${wedding.weddingDate}T00:00:00`
      )
    : null;
  const formattedDate =
    parsedWeddingDate && !Number.isNaN(parsedWeddingDate.getTime())
      ? parsedWeddingDate.toLocaleDateString("id-ID", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "Tanggal Belum Ditentukan";

  const groomLabel = wedding.groomName || "Calon Pengantin Pria";
  const brideLabel = wedding.brideName || "Calon Pengantin Wanita";

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E6DFD3] shadow-editorial-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF5E8] border border-[#E8CF9A] text-[#855F22] text-[11px] font-semibold">
            <Heart className="w-3.5 h-3.5 fill-[#8C3B2B] text-[#8C3B2B] shrink-0" aria-hidden="true" />
            <span>Hitung Mundur Hari Bahagia</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] font-serif tracking-tight leading-tight min-w-0 break-words">
            {`${groomLabel} & ${brideLabel}`}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
              <span>{wedding.weddingDate ? formattedDate : "Atur tanggal di halaman Akun"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
              <span>{wedding.city || "Lokasi Acara"}</span>
            </span>
          </div>
        </div>

        <div
          className="grid grid-cols-4 gap-1.5 xs:gap-2 sm:gap-3 w-full lg:w-auto shrink-0"
          aria-label="Hitung mundur waktu menuju hari pernikahan"
        >
          {[
            { label: "Hari", value: timeLeft.days },
            { label: "Jam", value: timeLeft.hours },
            { label: "Menit", value: timeLeft.minutes },
            { label: "Detik", value: timeLeft.seconds },
          ].map((item) => (
            <div
              key={item.label}
              className="flex flex-col items-center justify-center min-w-0 lg:min-w-[74px] py-2.5 sm:py-3 px-1.5 sm:px-2 bg-[#FAF8F5] rounded-xl border border-[#E6DFD3]"
            >
              <span className="text-base xs:text-lg sm:text-2xl font-bold text-[#1C1917] font-mono tabular-nums tracking-tight">
                {String(item.value).padStart(2, "0")}
              </span>
              <span className="text-[11px] font-medium text-[#57534E] mt-0.5">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
