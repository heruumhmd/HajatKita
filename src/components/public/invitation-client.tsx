"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, CalendarPlus, CheckCircle2, Heart, MapPin, Send } from "lucide-react";
import { formatDateIndo } from "@/lib/utils";
import { logger } from "@/lib/logger";
import type { PublicInvitationData } from "@/server/wedding/public-view";

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildLocationLabel(venueName?: string, city?: string): string {
  const v = (venueName || "").trim();
  const c = (city || "").trim();
  if (!v) return c;
  if (!c) return v;
  if (v.toLowerCase().includes(c.toLowerCase())) return v;
  return `${v}, ${c}`;
}

function buildGoogleCalendarUrl(title: string, dateStr: string, location: string): string | null {
  const clean = (dateStr || "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const compact = clean.replace(/-/g, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Pernikahan ${title}`,
    dates: `${compact}/${compact}`,
    details: "Undangan digital pernikahan melalui HajatKita.",
  });
  if (location) params.set("location", location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [phase, setPhase] = useState<"HIDDEN" | "FUTURE" | "TODAY" | "PAST">("HIDDEN");
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    if (!targetDate) {
      setPhase("HIDDEN");
      return;
    }
    const trimmed = targetDate.trim();
    const target = new Date(trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00`);
    const targetMs = target.getTime();
    if (Number.isNaN(targetMs)) {
      setPhase("HIDDEN");
      return;
    }

    let intervalId: number | null = null;

    const tick = (): boolean => {
      const now = new Date();
      if (getLocalDateKey(target) === getLocalDateKey(now)) {
        setPhase("TODAY");
        return false;
      }
      const diff = targetMs - now.getTime();
      if (diff <= 0) {
        setPhase("PAST");
        return false;
      }
      setPhase("FUTURE");
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
      return true;
    };

    if (tick()) {
      intervalId = window.setInterval(() => {
        if (!tick() && intervalId !== null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
      }, 1000);
    }
    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, [targetDate]);

  if (phase === "HIDDEN") return null;

  if (phase === "TODAY") {
    return (
      <div className="mx-auto max-w-sm rounded-xl bg-[#FBF5E8] px-4 py-3 text-center">
        <p className="font-serif text-base font-bold text-[#8C3B2B]">
          Hari Bahagia Tiba Hari Ini
        </p>
      </div>
    );
  }

  if (phase === "PAST") {
    return (
      <div className="mx-auto max-w-sm rounded-xl bg-[#F3EFE8] px-4 py-3 text-center">
        <p className="text-xs font-medium text-[#57534E]">
          Terima kasih atas doa restu di hari bahagia kami.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-sm mx-auto" aria-label="Hitung mundur hari pernikahan">
      {[
        { label: "Hari", value: timeLeft.days },
        { label: "Jam", value: timeLeft.hours },
        { label: "Menit", value: timeLeft.minutes },
        { label: "Detik", value: timeLeft.seconds },
      ].map((unit) => (
        <div
          key={unit.label}
          className="rounded-xl bg-[#F3EFE8]/85 py-2.5 px-2 text-center"
        >
          <p className="font-mono text-lg sm:text-xl font-bold text-[#1C1917] tabular-nums">
            {String(unit.value).padStart(2, "0")}
          </p>
          <p className="text-[11px] font-medium text-[#57534E]">{unit.label}</p>
        </div>
      ))}
    </div>
  );
}

export function InvitationClient({
  initialData,
  slug,
}: {
  initialData: PublicInvitationData;
  slug: string;
}) {
  const wedding = initialData.wedding!;
  const [wishes, setWishes] = useState(initialData.wishes || []);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestPaxInput, setGuestPaxInput] = useState("2");
  const [guestSide, setGuestSide] = useState<"GROOM" | "BRIDE" | "BOTH">("BOTH");
  const [rsvpStatus, setRsvpStatus] = useState<"CONFIRMED_ATTENDING" | "DECLINED">(
    "CONFIRMED_ATTENDING"
  );
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  const nameId = useId();
  const phoneId = useId();
  const paxId = useId();
  const sideId = useId();
  const notesId = useId();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const toParam = new URLSearchParams(window.location.search).get("to");
      if (toParam && toParam.trim()) {
        setGuestName(toParam.trim());
      }
    }
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const cleanName = guestName.trim();
    if (!cleanName) {
      setErrorMessage("Nama tamu wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSubmittedMessage(null);

    try {
      const parsedPax = parseInt(guestPaxInput, 10);
      const safePax = Number.isFinite(parsedPax) ? Math.min(20, Math.max(1, parsedPax)) : 2;
      const res = await fetch("/api/wedding/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RSVP",
          slug,
          guest: {
            name: cleanName,
            phone: guestPhone.trim() || "-",
            pax: rsvpStatus === "DECLINED" ? 0 : safePax,
            side: guestSide,
            rsvpStatus,
            notes: notes.trim(),
          },
        }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Gagal mengirim konfirmasi kehadiran.");
        return;
      }

      if (notes.trim()) {
        const cleanNote = notes.trim();
        setWishes((prev) => [
          {
            id: `local-${Date.now()}`,
            name: cleanName,
            rsvpStatus,
            notes: cleanNote,
          },
          ...prev,
        ]);
      }
      setSubmittedMessage("Terima kasih, konfirmasi kehadiran Anda telah tercatat.");
      setNotes("");
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => setSubmittedMessage(null), 5000);
    } catch (err) {
      logger.warn("RSVP submission failed", err);
      setErrorMessage("Terjadi kendala jaringan. Silakan coba kembali.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const coupleTitle =
    [wedding.groomName, wedding.brideName].filter(Boolean).join(" & ") || wedding.title;
  const locationLabel = buildLocationLabel(wedding.venueName, wedding.city);
  const mapsQuery = [wedding.venueAddress, locationLabel].filter(Boolean).join(", ");
  const mapsUrl = mapsQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`
    : null;
  const calendarUrl = buildGoogleCalendarUrl(coupleTitle, wedding.weddingDate, locationLabel);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-10 text-center shadow-editorial-sm space-y-5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#855F22]">
            Undangan Pernikahan
          </p>
          <div className="space-y-3">
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#1C1917] leading-tight [text-wrap:balance]">
              {coupleTitle}
            </h1>
            <div className="mx-auto h-px w-16 bg-[#C29B52]" aria-hidden="true" />
          </div>

          <div className="flex flex-col items-center gap-2 text-sm text-[#57534E]">
            {wedding.weddingDate ? (
              <p className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
                <span>{formatDateIndo(wedding.weddingDate)}</span>
              </p>
            ) : null}
            {locationLabel ? (
              <p className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#8C3B2B] shrink-0" aria-hidden="true" />
                <span>{locationLabel}</span>
              </p>
            ) : null}
            {wedding.venueAddress ? (
              <p className="max-w-md text-xs text-[#57534E]">{wedding.venueAddress}</p>
            ) : null}
          </div>

          <CountdownTimer targetDate={wedding.weddingDate} />

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D5CBB8] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#8C3B2B]" aria-hidden="true" />
                <span>Buka Google Maps</span>
              </a>
            ) : null}
            {calendarUrl ? (
              <a
                href={calendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D5CBB8] bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[#8C3B2B]" aria-hidden="true" />
                <span>Simpan ke Kalender</span>
              </a>
            ) : null}
            <Link
              href={`/registry/${encodeURIComponent(slug)}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#FBF5E8] hover:bg-[#F5E7C8] px-4 py-2 text-xs font-semibold text-[#855F22] transition-colors"
            >
              <Heart className="h-3.5 w-3.5 text-[#8C3B2B]" aria-hidden="true" />
              <span>Lihat Daftar Kado</span>
            </Link>
          </div>
        </header>

        <section
          aria-labelledby="rsvp-heading"
          className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8 shadow-editorial-sm"
        >
          <h2 id="rsvp-heading" className="font-serif text-xl font-bold text-[#1C1917]">
            Konfirmasi Kehadiran (RSVP)
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Mohon lengkapi data berikut untuk membantu persiapan acara.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {submittedMessage ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-semibold text-[#166534]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submittedMessage}</span>
              </div>
            ) : null}
            {errorMessage ? (
              <div
                role="alert"
                className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
              >
                {errorMessage}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={nameId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                  Nama Lengkap
                </label>
                <input
                  id={nameId}
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Contoh: Budi Santoso & Keluarga"
                  className="w-full min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor={phoneId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                  No. WhatsApp (opsional)
                </label>
                <input
                  id={phoneId}
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="w-full min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
            </div>

            <fieldset>
              <legend className="text-xs font-semibold text-[#1C1917] mb-2">
                Status Kehadiran
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                <label
                  htmlFor="rsvp-status-attending"
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#8C3B2B] focus-within:ring-offset-2 ${
                    rsvpStatus === "CONFIRMED_ATTENDING"
                      ? "border-[#8C3B2B] bg-[#F8ECE9] text-[#8C3B2B]"
                      : "border-[#D5CBB8] bg-white text-[#57534E]"
                  }`}
                >
                  <input
                    id="rsvp-status-attending"
                    type="radio"
                    name="rsvpStatus"
                    value="CONFIRMED_ATTENDING"
                    checked={rsvpStatus === "CONFIRMED_ATTENDING"}
                    onChange={() => setRsvpStatus("CONFIRMED_ATTENDING")}
                    className="sr-only"
                  />
                  Hadir
                </label>
                <label
                  htmlFor="rsvp-status-declined"
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-[#8C3B2B] focus-within:ring-offset-2 ${
                    rsvpStatus === "DECLINED"
                      ? "border-[#1C1917] bg-[#F3EFE8] text-[#1C1917]"
                      : "border-[#D5CBB8] bg-white text-[#57534E]"
                  }`}
                >
                  <input
                    id="rsvp-status-declined"
                    type="radio"
                    name="rsvpStatus"
                    value="DECLINED"
                    checked={rsvpStatus === "DECLINED"}
                    onChange={() => setRsvpStatus("DECLINED")}
                    className="sr-only"
                  />
                  Berhalangan
                </label>
              </div>
            </fieldset>

            <div className={`grid grid-cols-1 gap-3 ${rsvpStatus === "DECLINED" ? "" : "sm:grid-cols-2"}`}>
              {rsvpStatus !== "DECLINED" ? (
                <div>
                  <label htmlFor={paxId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Jumlah Tamu
                  </label>
                  <input
                    id={paxId}
                    type="number"
                    min={1}
                    max={20}
                    value={guestPaxInput}
                    onChange={(e) => setGuestPaxInput(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                  />
                </div>
              ) : null}
              <div>
                <label htmlFor={sideId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                  Relasi Pihak
                </label>
                <select
                  id={sideId}
                  value={guestSide}
                  onChange={(e) => setGuestSide(e.target.value as "GROOM" | "BRIDE" | "BOTH")}
                  className="w-full min-h-[44px] rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                >
                  <option value="BOTH">Keduanya</option>
                  <option value="GROOM">Pihak Mempelai Pria</option>
                  <option value="BRIDE">Pihak Mempelai Wanita</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor={notesId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                Ucapan &amp; Doa (opsional)
              </label>
              <textarea
                id={notesId}
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Tulis doa atau pesan untuk kedua mempelai..."
                className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{isSubmitting ? "Mengirim..." : "Kirim Konfirmasi"}</span>
            </button>
          </form>
        </section>

        {wishes.length > 0 ? (
          <section
            aria-labelledby="wishes-heading"
            className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8 shadow-editorial-sm space-y-4"
          >
            <h2 id="wishes-heading" className="font-serif text-xl font-bold text-[#1C1917]">
              Ucapan &amp; Doa ({wishes.length})
            </h2>
            <ul className="space-y-3">
              {wishes.map((w) => (
                <li
                  key={w.id}
                  className="rounded-xl bg-[#FAF8F5] p-3.5 text-sm"
                >
                  <p className="font-semibold text-[#1C1917] break-words">{w.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#57534E] break-words [overflow-wrap:anywhere]">{w.notes}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
