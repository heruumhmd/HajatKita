"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ExternalLink, Gift } from "lucide-react";
import { formatRupiah, safeUrl } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { logger } from "@/lib/logger";
import type { PublicGiftItem, PublicRegistryData } from "@/server/wedding/public-view";

export function RegistryClient({
  initialData,
  slug,
}: {
  initialData: PublicRegistryData;
  slug: string;
}) {
  const wedding = initialData.wedding!;
  const [gifts, setGifts] = useState<PublicGiftItem[]>(initialData.postWedding || []);
  const [selectedRoom, setSelectedRoom] = useState<string>("ALL");
  const [selectedGift, setSelectedGift] = useState<PublicGiftItem | null>(null);
  const [friendName, setFriendName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const friendInputId = useId();

  const refreshGifts = async () => {
    try {
      const res = await fetch(`/api/wedding/sync?slug=${encodeURIComponent(slug)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        exists?: boolean;
        planData?: { postWedding?: PublicGiftItem[] };
      };
      if (data.exists && Array.isArray(data.planData?.postWedding)) {
        setGifts(data.planData.postWedding);
      }
    } catch (err) {
      logger.warn("Failed to refresh gift registry", err);
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGift || isSubmitting) return;
    const cleanName = friendName.trim();
    if (!cleanName) return;

    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/wedding/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CLAIM_GIFT",
          slug,
          itemId: selectedGift.id,
          friendName: cleanName,
        }),
      });
      const data = (await res.json()) as { success?: boolean; message?: string };

      if (res.status === 409) {
        setFeedback({
          type: "err",
          text: data.message || "Kado ini sudah diklaim tamu lain. Daftar telah diperbarui.",
        });
        await refreshGifts();
        setSelectedGift(null);
        return;
      }

      if (!res.ok || !data.success) {
        setFeedback({ type: "err", text: data.message || "Gagal mengklaim kado." });
        return;
      }

      setGifts((prev) =>
        prev.map((g) =>
          g.id === selectedGift.id ? { ...g, isAcquired: true, claimedBy: cleanName } : g
        )
      );
      setFeedback({ type: "ok", text: `Terima kasih, ${cleanName}. Kado berhasil dicatat.` });
      setSelectedGift(null);
      setFriendName("");
    } catch (err) {
      logger.warn("Gift claim request failed", err);
      setFeedback({ type: "err", text: "Terjadi kendala jaringan. Silakan coba kembali." });
    } finally {
      setIsSubmitting(false);
    }
  };

  const coupleTitle =
    [wedding.groomName, wedding.brideName].filter(Boolean).join(" & ") || "Pernikahan Kita";
  const uniqueRooms = Array.from(new Set(gifts.map((g) => g.roomCategory).filter(Boolean)));
  const visibleGifts =
    selectedRoom === "ALL" ? gifts : gifts.filter((g) => g.roomCategory === selectedRoom);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] px-4 py-10 sm:py-16">
      <main className="mx-auto max-w-3xl space-y-6">
        <Link
          href={`/invitation/${encodeURIComponent(slug)}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Kembali ke Undangan</span>
        </Link>

        <header className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8 shadow-editorial-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#855F22]">
            Daftar Kado Pernikahan
          </p>
          <h1 className="mt-2 font-serif text-2xl sm:text-4xl font-bold tracking-tight text-[#1C1917]">
            {coupleTitle}
          </h1>
          <p className="mt-2 text-sm text-[#57534E]">
            Pilih kado yang ingin dihadiahkan agar tidak terjadi duplikasi dengan tamu lain.
          </p>
        </header>

        {feedback ? (
          <div
            role={feedback.type === "ok" ? "status" : "alert"}
            className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {feedback.text}
          </div>
        ) : null}

        {uniqueRooms.length >= 2 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedRoom("ALL")}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                selectedRoom === "ALL"
                  ? "bg-[#8C3B2B] text-white"
                  : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
              }`}
            >
              Semua ({gifts.length})
            </button>
            {uniqueRooms.map((room) => (
              <button
                key={room}
                type="button"
                onClick={() => setSelectedRoom(room)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  selectedRoom === room
                    ? "bg-[#8C3B2B] text-white"
                    : "bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                {room}
              </button>
            ))}
          </div>
        ) : null}

        {visibleGifts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D5CBB8] bg-white p-8 text-center text-sm text-[#57534E]">
            Belum ada kado yang dibuka untuk publik saat ini.
          </div>
        ) : (
          <ul
            className={
              visibleGifts.length === 1
                ? "grid grid-cols-1 max-w-lg mx-auto gap-4"
                : "grid grid-cols-1 sm:grid-cols-2 gap-4"
            }
          >
            {visibleGifts.map((item) => {
              const url = safeUrl(item.purchaseUrl);
              return (
                <li
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-editorial-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#57534E]">
                        <Gift className="h-3 w-3 text-[#8C3B2B]" aria-hidden="true" />
                        {item.roomCategory}
                      </span>
                      {item.isAcquired ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          {item.claimedBy ? "Diklaim" : "Terpenuhi"}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-3 font-semibold text-base text-[#1C1917]">{item.name}</h2>
                    {item.brand && item.brand !== "Generic" ? (
                      <p className="text-xs text-[#57534E]">{item.brand}</p>
                    ) : null}
                    <p className="mt-2 font-mono text-sm font-bold text-[#8C3B2B] tabular-nums">
                      {formatRupiah(item.price)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-col gap-2 pt-3 border-t border-[#E6DFD3]">
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8C3B2B] hover:underline"
                      >
                        <span>Lihat Referensi Produk</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    ) : null}
                    {item.isAcquired ? (
                      <p className="text-xs text-[#57534E]">
                        {item.claimedBy
                          ? `Sudah dipilih oleh ${item.claimedBy}.`
                          : "Kebutuhan ini sudah terpenuhi."}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGift(item);
                          setFriendName("");
                        }}
                        className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] px-4 py-2 text-xs font-semibold text-white transition-colors"
                      >
                        Pilih Kado Ini
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <Modal
          isOpen={Boolean(selectedGift)}
          onClose={() => setSelectedGift(null)}
          title="Konfirmasi Pilihan Kado"
          description={selectedGift ? selectedGift.name : undefined}
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleClaim} className="space-y-4">
            <div>
              <label
                htmlFor={friendInputId}
                className="block text-xs font-semibold text-[#1C1917] mb-1.5"
              >
                Nama Anda
              </label>
              <input
                id={friendInputId}
                type="text"
                required
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Contoh: Budi Santoso & Keluarga"
                className="w-full rounded-xl border border-[#D5CBB8] bg-white px-3 py-2.5 text-base sm:text-sm text-[#1C1917] focus:border-[#8C3B2B] focus:outline-none"
              />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setSelectedGift(null)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5CBB8] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#8C3B2B] hover:bg-[#732F22] disabled:opacity-60 px-5 py-2 text-xs font-semibold text-white"
              >
                {isSubmitting ? "Menyimpan..." : "Konfirmasi"}
              </button>
            </div>
          </form>
        </Modal>
      </main>
    </div>
  );
}
