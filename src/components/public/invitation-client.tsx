"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, Heart, MapPin, Send } from "lucide-react";
import { formatDateIndo } from "@/lib/utils";
import { logger } from "@/lib/logger";
import type { PublicInvitationData } from "@/server/wedding/public-view";

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    if (!targetDate) return;
    const trimmed = targetDate.trim();
    const targetMs = new Date(trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00`).getTime();
    if (Number.isNaN(targetMs)) return;

    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [targetDate]);

  if (!targetDate) return null;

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
          className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] py-2.5 px-2 text-center"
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
        setWishes((prev) => {
          const matchIdx = prev.findIndex(
            (w) => w.name.toLowerCase().trim() === cleanName.toLowerCase()
          );
          if (matchIdx >= 0) {
            return prev.map((w, idx) =>
              idx === matchIdx ? { ...w, rsvpStatus, notes: cleanNote } : w
            );
          }
          return [
            {
              id: `local-${Date.now()}`,
              name: cleanName,
              rsvpStatus,
              notes: cleanNote,
            },
            ...prev,
          ];
        });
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

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-10 text-center shadow-editorial-sm space-y-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#855F22]">
            Undangan Pernikahan
          </p>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[#1C1917]">
            {coupleTitle}
          </h1>
          <div className="flex flex-col items-center gap-2 text-sm text-[#57534E]">
            {wedding.weddingDate ? (
              <p className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#8C3B2B]" aria-hidden="true" />
                <span>{formatDateIndo(wedding.weddingDate)}</span>
              </p>
            ) : null}
            {wedding.venueName || wedding.city ? (
              <p className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#8C3B2B]" aria-hidden="true" />
                <span>{[wedding.venueName, wedding.city].filter(Boolean).join(", ")}</span>
              </p>
            ) : null}
            {wedding.venueAddress ? (
              <p className="max-w-md text-xs text-[#57534E]">{wedding.venueAddress}</p>
            ) : null}
          </div>

          <CountdownTimer targetDate={wedding.weddingDate} />

          <div className="pt-2">
            <Link
              href={`/registry/${encodeURIComponent(slug)}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D5CBB8] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-[#F3EFE8]"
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
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submittedMessage}</span>
              </div>
            ) : null}
            {errorMessage ? (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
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
                  className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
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
                  className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
            </div>

            <fieldset>
              <legend className="text-xs font-semibold text-[#1C1917] mb-2">
                Status Kehadiran
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                <label
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    rsvpStatus === "CONFIRMED_ATTENDING"
                      ? "border-[#8C3B2B] bg-[#F8ECE9] text-[#8C3B2B]"
                      : "border-[#D5CBB8] bg-white text-[#57534E]"
                  }`}
                >
                  <input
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
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    rsvpStatus === "DECLINED"
                      ? "border-[#1E3A5F] bg-[#EDF2F7] text-[#1E3A5F]"
                      : "border-[#D5CBB8] bg-white text-[#57534E]"
                  }`}
                >
                  <input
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={paxId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                  Jumlah Tamu
                </label>
                <input
                  id={paxId}
                  type="number"
                  min={1}
                  max={20}
                  disabled={rsvpStatus === "DECLINED"}
                  value={guestPaxInput}
                  onChange={(e) => setGuestPaxInput(e.target.value)}
                  className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] disabled:bg-[#F3EFE8] focus:border-[#8C3B2B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor={sideId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                  Relasi Pihak
                </label>
                <select
                  id={sideId}
                  value={guestSide}
                  onChange={(e) => setGuestSide(e.target.value as "GROOM" | "BRIDE" | "BOTH")}
                  className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
                >
                  <option value="BOTH">Keduanya</option>
                  <option value="GROOM">Pihak Mempelai Pria</option>
                  <option value="BRIDE">Pihak Mempelai Wanita</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor={notesId} className="block text-xs font-semibold text-[#1C1917] mb-1">
                Ucapan & Doa (opsional)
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
              Ucapan & Doa ({wishes.length})
            </h2>
            <ul className="space-y-3">
              {wishes.map((w) => (
                <li
                  key={w.id}
                  className="rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] p-3.5 text-sm"
                >
                  <p className="font-semibold text-[#1C1917]">{w.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{w.notes}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
