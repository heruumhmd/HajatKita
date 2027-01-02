"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Heart, MapPin } from "lucide-react";
import { useWedding } from "@/context/wedding-context";

type DatePhase = "UNSET" | "FUTURE" | "TODAY" | "PAST";

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function CountdownCard() {
  const { wedding } = useWedding();
  const [phase, setPhase] = useState<DatePhase>("UNSET");
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    if (!wedding.weddingDate) {
      setPhase("UNSET");
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      return;
    }

    const dateStr = wedding.weddingDate.trim();
    const targetDate = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
    const target = targetDate.getTime();
    if (Number.isNaN(target)) {
      setPhase("UNSET");
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      return;
    }

    let intervalId: number | null = null;

    const updateCountdown = (): boolean => {
      const now = new Date();
      const targetKey = getLocalDateKey(targetDate);
      const todayKey = getLocalDateKey(now);
      const difference = target - now.getTime();

      if (targetKey === todayKey) {
        setPhase("TODAY");
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return false;
      } else if (difference > 0) {
        setPhase("FUTURE");
        setTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60),
        });
        return true;
      } else {
        setPhase("PAST");
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return false;
      }
    };

    if (updateCountdown()) {
      intervalId = window.setInterval(() => {
        if (!updateCountdown() && intervalId !== null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
      }, 1000);
    }
    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
    };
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
        <div className="space-y-2 min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
            <Heart className="w-3.5 h-3.5 fill-[#8C3B2B] text-[#8C3B2B] shrink-0" aria-hidden="true" />
            <span>Hitung Mundur Hari Bahagia</span>
          </p>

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

        {phase === "UNSET" ? (
          <Link
            href="/account"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#F3EFE8] hover:bg-[#E6DFD3] px-5 py-3 text-xs font-semibold text-[#1C1917] transition-colors shrink-0 w-full lg:w-auto"
          >
            <Calendar className="w-4 h-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
            <span>Atur Tanggal Pernikahan</span>
          </Link>
        ) : phase === "TODAY" ? (
          <div className="rounded-xl bg-[#FBF5E8] px-5 py-3.5 text-center shrink-0 w-full lg:w-auto">
            <p className="font-serif text-base font-bold text-[#8C3B2B]">
              Hari Bahagia Tiba Hari Ini
            </p>
            <p className="text-xs text-[#6B4B1B] mt-0.5">{formattedDate}</p>
          </div>
        ) : phase === "PAST" ? (
          <div className="rounded-xl bg-[#F3EFE8]/85 px-5 py-3.5 text-center shrink-0 w-full lg:w-auto">
            <p className="font-serif text-sm font-bold text-[#1C1917]">
              Hari Bahagia Telah Berlangsung
            </p>
            <p className="text-xs text-[#57534E] mt-0.5">{formattedDate}</p>
          </div>
        ) : (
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
                className="flex flex-col items-center justify-center min-w-0 lg:min-w-[74px] py-2.5 sm:py-3 px-1.5 sm:px-2 bg-[#F3EFE8]/85 rounded-xl"
              >
                <span className="text-base xs:text-lg sm:text-2xl font-bold text-[#1C1917] font-mono tabular-nums tracking-tight">
                  {String(item.value).padStart(2, "0")}
                </span>
                <span className="text-[11px] font-medium text-[#57534E] mt-0.5">{item.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
