import {
  pgTable,
  text,
  varchar,
  timestamp,
  numeric,
  boolean,
  integer,
  uuid,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// 1. Users Table (NextAuth & App Compatible)
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    nickname: varchar("nickname", { length: 100 }),
    email: varchar("email", { length: 255 }).unique().notNull(),
    emailVerified: timestamp("email_verified", { withTimezone: true }),
    image: text("image"),
    avatarCardId: varchar("avatar_card_id", { length: 50 }).default("cat-prince"),
    role: varchar("role", { length: 50 }).default("GROOM"),
    phone: varchar("phone", { length: 50 }),
    bio: text("bio"),
    tokenVersion: integer("token_version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [uniqueIndex("idx_users_unique_lower_email").on(sql`lower(${table.email})`)]
);

// 2. Shared Wedding Project Workspace
export const weddings = pgTable(
  "weddings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 255 }).notNull().default("Pernikahan Kita"),
    inviteCode: varchar("invite_code", { length: 30 }).unique().notNull(),
    groomName: varchar("groom_name", { length: 255 }),
    brideName: varchar("bride_name", { length: 255 }),
    weddingDate: varchar("wedding_date", { length: 100 }),
    city: varchar("city", { length: 100 }),
    targetBudget: numeric("target_budget", { precision: 15, scale: 2 }).default("0"),
    currentSavings: numeric("current_savings", { precision: 15, scale: 2 }).default("0"),
    slug: varchar("slug", { length: 100 }),
    venueName: varchar("venue_name", { length: 255 }),
    venueAddress: text("venue_address"),
    maharDetails: text("mahar_details"),
    waliNikah: varchar("wali_nikah", { length: 255 }),
    penghulu: varchar("penghulu", { length: 255 }),
    saksiNikah: varchar("saksi_nikah", { length: 255 }),
    isPartnerConnected: boolean("is_partner_connected").notNull().default(false),
    partnerName: varchar("partner_name", { length: 255 }),
    partnerEmail: varchar("partner_email", { length: 255 }),
    partnerRole: varchar("partner_role", { length: 50 }),
    partnerAvatarCardId: varchar("partner_avatar_card_id", { length: 50 }),
    primaryUserEmail: varchar("primary_user_email", { length: 255 }),
    partnerUserEmail: varchar("partner_user_email", { length: 255 }),
    planData: text("plan_data"),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index("idx_weddings_lower_primary").on(sql`lower(${table.primaryUserEmail})`, table.updatedAt.desc()),
    index("idx_weddings_lower_partner_user").on(sql`lower(${table.partnerUserEmail})`),
    index("idx_weddings_lower_partner").on(sql`lower(${table.partnerEmail})`),
    index("idx_weddings_upper_invite_code").on(sql`upper(${table.inviteCode})`),
    uniqueIndex("idx_weddings_unique_lower_slug")
      .on(sql`lower(${table.slug})`)
      .where(sql`${table.slug} IS NOT NULL AND ${table.slug} != ''`),
    uniqueIndex("idx_weddings_unique_solo_primary")
      .on(sql`lower(${table.primaryUserEmail})`)
      .where(
        sql`${table.primaryUserEmail} IS NOT NULL AND ${table.primaryUserEmail} != '' AND ${table.isPartnerConnected} = FALSE`
      ),
    check(
      "chk_weddings_no_self_pair",
      sql`${table.partnerUserEmail} IS NULL OR ${table.primaryUserEmail} IS NULL OR lower(${table.partnerUserEmail}) != lower(${table.primaryUserEmail})`
    ),
  ]
);

// 3. Couple Pairing History
export const coupleHistory = pgTable(
  "couple_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    user1Email: varchar("user1_email", { length: 255 }).notNull(),
    user2Email: varchar("user2_email", { length: 255 }).notNull(),
    weddingId: uuid("wedding_id")
      .notNull()
      .references(() => weddings.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 50 }).notNull().default("ACTIVE"),
    unpairedAt: timestamp("unpaired_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index("idx_couple_history_lower_users").on(
      sql`lower(${table.user1Email})`,
      sql`lower(${table.user2Email})`,
      table.status
    ),
    index("idx_couple_history_wedding_id").on(table.weddingId),
    uniqueIndex("idx_couple_history_unique_active_wedding")
      .on(table.weddingId)
      .where(sql`${table.status} = 'ACTIVE'`),
    uniqueIndex("idx_couple_history_unique_active_user1")
      .on(sql`lower(${table.user1Email})`)
      .where(sql`${table.status} = 'ACTIVE'`),
    uniqueIndex("idx_couple_history_unique_active_user2")
      .on(sql`lower(${table.user2Email})`)
      .where(sql`${table.status} = 'ACTIVE'`),
  ]
);

// 4. Persistent Rate Limits Table (Serverless-safe)
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: varchar("key", { length: 255 }).primaryKey(),
    count: integer("count").notNull().default(1),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("idx_rate_limits_reset_at").on(table.resetAt)]
);

// 5. Google Drive Connection for Guest Moments Camera
export const driveConnections = pgTable("drive_connections", {
  id: varchar("id", { length: 64 }).primaryKey(),
  folderId: varchar("folder_id", { length: 128 }).notNull(),
  folderName: varchar("folder_name", { length: 255 }),
  connectedEmail: varchar("connected_email", { length: 255 }),
  encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
  connectedByEmail: varchar("connected_by_email", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// 6. Anonymous Guest Camera Sessions (HttpOnly cookie SHA-256 hash)
export const guestCameraSessions = pgTable(
  "guest_camera_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionHash: varchar("session_hash", { length: 64 }).unique().notNull(),
    guestName: varchar("guest_name", { length: 80 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [index("idx_guest_camera_sessions_last_seen").on(table.lastSeenAt)]
);

// 7. Guest Captured Media Metadata & Per-Guest Quota Tracking
export const guestMediaItems = pgTable(
  "guest_media_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => guestCameraSessions.id, { onDelete: "cascade" }),
    mediaType: varchar("media_type", { length: 16 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    driveFileId: varchar("drive_file_id", { length: 128 }),
    driveWebViewLink: text("drive_web_view_link"),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    byteSize: integer("byte_size").notNull().default(0),
    filterPreset: varchar("filter_preset", { length: 40 }).notNull().default("asli"),
    guestName: varchar("guest_name", { length: 80 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_guest_media_session_status_type").on(
      table.sessionId,
      table.status,
      table.mediaType
    ),
    index("idx_guest_media_created_at").on(table.createdAt.desc()),
    uniqueIndex("idx_guest_media_unique_drive_file_id")
      .on(table.driveFileId)
      .where(sql`${table.driveFileId} IS NOT NULL`),
    index("idx_guest_media_uploaded_created")
      .on(table.createdAt.desc())
      .where(sql`${table.status} = 'uploaded'`),
    index("idx_guest_media_session_uploaded_created")
      .on(table.sessionId, table.createdAt.desc())
      .where(sql`${table.status} = 'uploaded'`),
    index("idx_guest_media_uploaded_stats")
      .on(table.mediaType, table.sessionId)
      .where(sql`${table.status} = 'uploaded'`),
    index("idx_guest_media_session_active_quota")
      .on(table.sessionId, table.mediaType, table.createdAt.desc())
      .where(sql`${table.status} IN ('uploaded', 'pending')`),
    check("chk_guest_media_type", sql`${table.mediaType} IN ('photo', 'video')`),
    check(
      "chk_guest_media_status",
      sql`${table.status} IN ('pending', 'uploaded', 'deleted')`
    ),
  ]
);
