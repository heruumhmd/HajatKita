import { z } from "zod";

export const uuidSchema = z.string().trim().uuid({ error: "Format weddingId tidak valid" });

export const rsvpSchema = z.object({
  action: z.literal("RSVP"),
  weddingId: uuidSchema.optional(),
  slug: z.string().trim().max(120).optional(),
  guest: z.object({
    name: z
      .string()
      .trim()
      .min(1, { error: "Nama tamu wajib diisi" })
      .max(100, { error: "Nama maksimal 100 karakter" }),
    phone: z
      .string()
      .max(30, { error: "Nomor telepon maksimal 30 karakter" })
      .optional()
      .default("-"),
    notes: z
      .string()
      .max(500, { error: "Catatan maksimal 500 karakter" })
      .optional()
      .default(""),
    pax: z
      .number()
      .int({ error: "Jumlah pax harus bilangan bulat" })
      .min(0, { error: "Pax minimal 0" })
      .max(20, { error: "Pax maksimal 20" })
      .optional()
      .default(2),
    side: z
      .enum(["GROOM", "BRIDE", "BOTH"], {
        error: "Pihak pengundang harus GROOM, BRIDE, atau BOTH",
      })
      .optional()
      .default("BOTH"),
    rsvpStatus: z
      .enum(["CONFIRMED_ATTENDING", "DECLINED"], {
        error: "Status RSVP harus CONFIRMED_ATTENDING atau DECLINED",
      })
      .optional()
      .default("CONFIRMED_ATTENDING"),
  }),
});

export const claimGiftSchema = z.object({
  action: z.literal("CLAIM_GIFT"),
  weddingId: uuidSchema.optional(),
  slug: z.string().trim().max(120).optional(),
  itemId: z.string().trim().min(1, { error: "ID kado wajib diisi" }),
  friendName: z
    .string()
    .trim()
    .min(1, { error: "Nama pemberi kado wajib diisi" })
    .max(100, { error: "Nama maksimal 100 karakter" }),
});

export const pairStrategySchema = z
  .enum(["AUTO", "MERGE_RICHEST_PRIORITY", "KEEP_RICHEST", "KEEP_TARGET", "KEEP_JOINER"])
  .optional()
  .default("AUTO");

export const pairPreviewSchema = z.object({
  inviteCode: z
    .string({ error: "Kode pasangan wajib diisi" })
    .trim()
    .min(1, { error: "Kode pasangan wajib diisi" })
    .max(40),
});

export const pairSchema = z.object({
  inviteCode: z
    .string({ error: "Kode pasangan wajib diisi" })
    .trim()
    .min(1, { error: "Kode pasangan wajib diisi" })
    .max(40),
  userName: z.string().trim().max(120).optional(),
  userRole: z.enum(["GROOM", "BRIDE"]).optional(),
  userAvatarCardId: z.string().trim().max(60).optional(),
  strategy: pairStrategySchema,
});

export const unpairSchema = z.object({
  weddingId: uuidSchema.optional(),
});

export const resetSchema = z.object({
  weddingId: uuidSchema.optional(),
  baseVersion: z.number().int().min(0).optional(),
});

export const slugSchema = z
  .string()
  .trim()
  .max(100, { error: "Slug maksimal 100 karakter" })
  .refine(
    (v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.toLowerCase()),
    { error: "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung di tengah" }
  );

export const weddingPayloadSchema = z
  .object({
    title: z.string().max(255, { error: "Judul maksimal 255 karakter" }).nullable().optional(),
    groomName: z.string().max(255, { error: "Nama calon suami maksimal 255 karakter" }).nullable().optional(),
    brideName: z.string().max(255, { error: "Nama calon istri maksimal 255 karakter" }).nullable().optional(),
    weddingDate: z.string().max(100, { error: "Tanggal acara maksimal 100 karakter" }).nullable().optional(),
    city: z.string().max(100, { error: "Kota acara maksimal 100 karakter" }).nullable().optional(),
    venueName: z.string().max(255, { error: "Nama tempat maksimal 255 karakter" }).nullable().optional(),
    waliNikah: z.string().max(255, { error: "Wali nikah maksimal 255 karakter" }).nullable().optional(),
    penghulu: z.string().max(255, { error: "Penghulu maksimal 255 karakter" }).nullable().optional(),
    saksiNikah: z.string().max(255, { error: "Saksi nikah maksimal 255 karakter" }).nullable().optional(),
    slug: slugSchema.nullable().optional(),
    targetBudget: z
      .number()
      .finite({ error: "Target budget harus berupa angka valid" })
      .min(0, { error: "Target budget tidak boleh negatif" })
      .max(9_999_999_999_999, { error: "Target budget melebihi batas maksimal" })
      .nullable()
      .optional(),
    currentSavings: z
      .number()
      .finite({ error: "Tabungan saat ini harus berupa angka valid" })
      .min(0, { error: "Tabungan saat ini tidak boleh negatif" })
      .max(9_999_999_999_999, { error: "Tabungan saat ini melebihi batas maksimal" })
      .nullable()
      .optional(),
  })
  .passthrough();

export const syncPayloadSchema = z
  .object({
    baseVersion: z.number().int().min(0).optional(),
    resetAt: z.number().nonnegative().optional(),
    explicitProfileSave: z.boolean().optional(),
    wedding: weddingPayloadSchema.optional(),
    user: z.record(z.string(), z.unknown()).nullable().optional(),
    savingContributions: z.array(z.record(z.string(), z.unknown())).optional(),
    checklist: z.array(z.record(z.string(), z.unknown())).optional(),
    seserahan: z.array(z.record(z.string(), z.unknown())).optional(),
    postWedding: z.array(z.record(z.string(), z.unknown())).optional(),
    guests: z.array(z.record(z.string(), z.unknown())).optional(),
    familyQuota: z.record(z.string(), z.unknown()).nullable().optional(),
    rundown: z.array(z.record(z.string(), z.unknown())).optional(),
    budgetCategories: z.array(z.record(z.string(), z.unknown())).optional(),
    vendors: z.array(z.record(z.string(), z.unknown())).optional(),
    alignmentTopics: z.array(z.record(z.string(), z.unknown())).optional(),
    adminSteps: z.array(z.record(z.string(), z.unknown())).optional(),
    activityLogs: z.array(z.record(z.string(), z.unknown())).optional(),
    lifeGoals: z.array(z.record(z.string(), z.unknown())).optional(),
    deletedItemIds: z.array(z.string()).max(1000).optional(),
  })
  .passthrough();

export type RsvpInput = z.infer<typeof rsvpSchema>;
export type ClaimGiftInput = z.infer<typeof claimGiftSchema>;
export type PairInput = z.infer<typeof pairSchema>;
export type UnpairInput = z.infer<typeof unpairSchema>;
