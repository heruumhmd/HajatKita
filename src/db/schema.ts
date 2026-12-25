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
