"use client";

import { useCallback } from "react";
import type {
  FamilyQuota,
  GuestItem,
  PostWeddingItem,
  RSVPStatus,
  RundownItem,
  SeserahanItem,
  VendorMilestone,
} from "@/types";
import type { AddActivityFn } from "@/hooks/use-planning-actions";

interface UseGuestActionsParams {
  actorName: string;
  actorRole: "GROOM" | "BRIDE" | "COLLABORATOR";
  setSeserahan: React.Dispatch<React.SetStateAction<SeserahanItem[]>>;
  setPostWedding: React.Dispatch<React.SetStateAction<PostWeddingItem[]>>;
  setGuests: React.Dispatch<React.SetStateAction<GuestItem[]>>;
  setFamilyQuota: React.Dispatch<React.SetStateAction<FamilyQuota>>;
  setRundown: React.Dispatch<React.SetStateAction<RundownItem[]>>;
  setVendors: React.Dispatch<React.SetStateAction<VendorMilestone[]>>;
  trackDeletedId: (id: string) => void;
  markDirty: () => void;
  addActivity: AddActivityFn;
}

export function useGuestActions({
  actorName,
  actorRole,
  setSeserahan,
  setPostWedding,
  setGuests,
  setFamilyQuota,
  setRundown,
  setVendors,
  trackDeletedId,
  markDirty,
  addActivity,
}: UseGuestActionsParams) {
  const addSeserahan = useCallback(
    (item: Omit<SeserahanItem, "id">) => {
      const id = `ses-${crypto.randomUUID()}`;
      setSeserahan((prev) => [...prev, { ...item, id, _updatedAt: Date.now() }]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan seserahan "${item.name}"`, {
        actionType: "CREATE",
        module: "SESERAHAN",
      });
    },
    [actorName, actorRole, setSeserahan, markDirty, addActivity]
  );

  const editSeserahan = useCallback(
    (item: SeserahanItem) => {
      setSeserahan((prev) =>
        prev.map((s) => (s.id === item.id ? { ...item, _updatedAt: Date.now() } : s))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui seserahan "${item.name}"`, {
        actionType: "UPDATE",
        module: "SESERAHAN",
      });
    },
    [actorName, actorRole, setSeserahan, markDirty, addActivity]
  );

  const toggleSeserahan = useCallback(
    (id: string) => {
      setSeserahan((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, isPurchased: !s.isPurchased, _updatedAt: Date.now() } : s
        )
      );
      markDirty();
      addActivity(actorName, actorRole, "Mengubah status pembelian seserahan", {
        actionType: "STATUS",
        module: "SESERAHAN",
      });
    },
    [actorName, actorRole, setSeserahan, markDirty, addActivity]
  );

  const deleteSeserahan = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setSeserahan((prev) => prev.filter((s) => s.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus item seserahan", {
        actionType: "DELETE",
        module: "SESERAHAN",
      });
    },
    [actorName, actorRole, setSeserahan, trackDeletedId, markDirty, addActivity]
  );

  const addPostWedding = useCallback(
    (item: Omit<PostWeddingItem, "id">) => {
      const id = `pw-${crypto.randomUUID()}`;
      setPostWedding((prev) => [...prev, { ...item, id, _updatedAt: Date.now() }]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan wishlist "${item.name}"`, {
        actionType: "CREATE",
        module: "POST_WEDDING",
      });
    },
    [actorName, actorRole, setPostWedding, markDirty, addActivity]
  );

  const editPostWedding = useCallback(
    (item: PostWeddingItem) => {
      setPostWedding((prev) =>
        prev.map((p) => (p.id === item.id ? { ...item, _updatedAt: Date.now() } : p))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui wishlist "${item.name}"`, {
        actionType: "UPDATE",
        module: "POST_WEDDING",
      });
    },
    [actorName, actorRole, setPostWedding, markDirty, addActivity]
  );

  const togglePostWedding = useCallback(
    (id: string) => {
      setPostWedding((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const nextAcquired = !p.isAcquired;
          return {
            ...p,
            isAcquired: nextAcquired,
            claimedBy: nextAcquired ? p.claimedBy : "",
            _updatedAt: Date.now(),
          };
        })
      );
      markDirty();
      addActivity(actorName, actorRole, "Mengubah status item pasca-nikah", {
        actionType: "STATUS",
        module: "POST_WEDDING",
      });
    },
    [actorName, actorRole, setPostWedding, markDirty, addActivity]
  );

  const claimPostWedding = useCallback(
    (id: string, friendName: string) => {
      setPostWedding((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, isAcquired: true, claimedBy: friendName, _updatedAt: Date.now() }
            : p
        )
      );
      markDirty();
      addActivity(actorName, actorRole, `Kado diklaim oleh ${friendName}`, {
        actionType: "CLAIM",
        module: "POST_WEDDING",
      });
    },
    [actorName, actorRole, setPostWedding, markDirty, addActivity]
  );

  const deletePostWedding = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setPostWedding((prev) => prev.filter((p) => p.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus item wishlist pasca-nikah", {
        actionType: "DELETE",
        module: "POST_WEDDING",
      });
    },
    [actorName, actorRole, setPostWedding, trackDeletedId, markDirty, addActivity]
  );

  const addGuest = useCallback(
    (item: Omit<GuestItem, "id">) => {
      const id = `gst-${crypto.randomUUID()}`;
      setGuests((prev) => [...prev, { ...item, id, _updatedAt: Date.now() }]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan tamu "${item.name}"`, {
        actionType: "CREATE",
        module: "GUESTS",
      });
    },
    [actorName, actorRole, setGuests, markDirty, addActivity]
  );

  const editGuest = useCallback(
    (item: GuestItem) => {
      setGuests((prev) =>
        prev.map((g) => (g.id === item.id ? { ...item, _updatedAt: Date.now() } : g))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui data tamu "${item.name}"`, {
        actionType: "UPDATE",
        module: "GUESTS",
      });
    },
    [actorName, actorRole, setGuests, markDirty, addActivity]
  );

  const deleteGuest = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setGuests((prev) => prev.filter((g) => g.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus tamu dari daftar undangan", {
        actionType: "DELETE",
        module: "GUESTS",
      });
    },
    [actorName, actorRole, setGuests, trackDeletedId, markDirty, addActivity]
  );

  const updateGuestRSVP = useCallback(
    (id: string, status: RSVPStatus, pax?: number, note?: string) => {
      setGuests((prev) =>
        prev.map((g) =>
          g.id === id
            ? {
                ...g,
                rsvpStatus: status,
                pax: pax ?? g.pax,
                notes: note ?? g.notes,
                _updatedAt: Date.now(),
              }
            : g
        )
      );
      markDirty();
      addActivity(actorName, actorRole, "Memperbarui status RSVP tamu", {
        actionType: "STATUS",
        module: "GUESTS",
      });
    },
    [actorName, actorRole, setGuests, markDirty, addActivity]
  );

  const recordEnvelope = useCallback(
    (guestId: string, amount: number, giftDesc?: string) => {
      setGuests((prev) =>
        prev.map((g) =>
          g.id === guestId
            ? {
                ...g,
                envelopeAmount: Math.max(0, Number(amount) || 0),
                giftDescription: giftDesc ?? g.giftDescription,
                _updatedAt: Date.now(),
              }
            : g
        )
      );
      markDirty();
      addActivity(actorName, actorRole, "Mencatat amplop/kado tamu", {
        actionType: "PAYMENT",
        module: "GUESTS",
      });
    },
    [actorName, actorRole, setGuests, markDirty, addActivity]
  );

  const updateFamilyQuota = useCallback(
    (quota: Partial<FamilyQuota>, options?: { silent?: boolean }) => {
      setFamilyQuota((prev) => ({ ...prev, ...quota, _updatedAt: Date.now() }));
      markDirty();
      if (!options?.silent) {
        addActivity(actorName, actorRole, "Memperbarui kuota tamu keluarga", {
          actionType: "UPDATE",
          module: "GUESTS",
        });
      }
    },
    [actorName, actorRole, setFamilyQuota, markDirty, addActivity]
  );

  const addRundown = useCallback(
    (item: Omit<RundownItem, "id">) => {
      const id = `rdn-${crypto.randomUUID()}`;
      setRundown((prev) => [...prev, { ...item, id, _updatedAt: Date.now() }]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan jadwal "${item.activity}"`, {
        actionType: "CREATE",
        module: "RUNDOWN",
      });
    },
    [actorName, actorRole, setRundown, markDirty, addActivity]
  );

  const editRundown = useCallback(
    (item: RundownItem) => {
      setRundown((prev) =>
        prev.map((r) => (r.id === item.id ? { ...item, _updatedAt: Date.now() } : r))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui jadwal "${item.activity}"`, {
        actionType: "UPDATE",
        module: "RUNDOWN",
      });
    },
    [actorName, actorRole, setRundown, markDirty, addActivity]
  );

  const deleteRundown = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setRundown((prev) => prev.filter((r) => r.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus jadwal rundown", {
        actionType: "DELETE",
        module: "RUNDOWN",
      });
    },
    [actorName, actorRole, setRundown, trackDeletedId, markDirty, addActivity]
  );

  const addVendor = useCallback(
    (item: Omit<VendorMilestone, "id">) => {
      const id = `vnd-${crypto.randomUUID()}`;
      setVendors((prev) => [...prev, { ...item, id, _updatedAt: Date.now() }]);
      markDirty();
      addActivity(actorName, actorRole, `Menambahkan vendor "${item.vendorName}"`, {
        actionType: "CREATE",
        module: "VENDORS",
      });
    },
    [actorName, actorRole, setVendors, markDirty, addActivity]
  );

  const editVendor = useCallback(
    (item: VendorMilestone) => {
      setVendors((prev) =>
        prev.map((v) => (v.id === item.id ? { ...item, _updatedAt: Date.now() } : v))
      );
      markDirty();
      addActivity(actorName, actorRole, `Memperbarui vendor "${item.vendorName}"`, {
        actionType: "UPDATE",
        module: "VENDORS",
      });
    },
    [actorName, actorRole, setVendors, markDirty, addActivity]
  );

  const toggleVendorStage = useCallback(
    (vendorId: string, stageIdx: number) => {
      const now = Date.now();
      setVendors((prev) =>
        prev.map((v) => {
          if (v.id !== vendorId || !Array.isArray(v.stages)) return v;
          return {
            ...v,
            stages: v.stages.map((st, idx) =>
              idx === stageIdx ? { ...st, isPaid: !st.isPaid, _updatedAt: now } : st
            ),
            _updatedAt: now,
          };
        })
      );
      markDirty();
      addActivity(actorName, actorRole, "Memperbarui status termin pembayaran vendor", {
        actionType: "PAYMENT",
        module: "VENDORS",
      });
    },
    [actorName, actorRole, setVendors, markDirty, addActivity]
  );

  const deleteVendor = useCallback(
    (id: string) => {
      trackDeletedId(id);
      setVendors((prev) => prev.filter((v) => v.id !== id));
      markDirty();
      addActivity(actorName, actorRole, "Menghapus vendor", {
        actionType: "DELETE",
        module: "VENDORS",
      });
    },
    [actorName, actorRole, setVendors, trackDeletedId, markDirty, addActivity]
  );

  return {
    addSeserahan,
    editSeserahan,
    toggleSeserahan,
    deleteSeserahan,
    addPostWedding,
    editPostWedding,
    togglePostWedding,
    claimPostWedding,
    deletePostWedding,
    addGuest,
    editGuest,
    deleteGuest,
    updateGuestRSVP,
    recordEnvelope,
    updateFamilyQuota,
    addRundown,
    editRundown,
    deleteRundown,
    addVendor,
    editVendor,
    toggleVendorStage,
    deleteVendor,
  };
}
