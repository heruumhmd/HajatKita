import { getSql } from "./index";

export async function ensureSchemaMigrations(): Promise<void> {
  const db = getSql();
  if (!db) {
    throw new Error("DATABASE_URL is not configured");
  }

  await db`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL,
      nickname VARCHAR(100),
      email VARCHAR(255) UNIQUE NOT NULL,
      email_verified TIMESTAMPTZ,
      image TEXT,
      avatar_card_id VARCHAR(50) DEFAULT 'cat-prince',
      role VARCHAR(50) DEFAULT 'GROOM',
      phone VARCHAR(50),
      bio TEXT,
      token_version INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS nickname VARCHAR(100);`;
  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_card_id VARCHAR(50) DEFAULT 'cat-prince';`;
  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'GROOM';`;
  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);`;
  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;`;
  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;`;
  await db`ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();`;

  await db`
    CREATE TABLE IF NOT EXISTS weddings (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(255) NOT NULL DEFAULT 'Pernikahan Kita',
      invite_code VARCHAR(30) UNIQUE NOT NULL,
      groom_name VARCHAR(255),
      bride_name VARCHAR(255),
      wedding_date VARCHAR(100),
      city VARCHAR(100),
      target_budget NUMERIC(15, 2) DEFAULT 0,
      current_savings NUMERIC(15, 2) DEFAULT 0,
      slug VARCHAR(100),
      venue_name VARCHAR(255),
      venue_address TEXT,
      mahar_details TEXT,
      wali_nikah VARCHAR(255),
      penghulu VARCHAR(255),
      saksi_nikah VARCHAR(255),
      is_partner_connected BOOLEAN DEFAULT FALSE,
      partner_name VARCHAR(255),
      partner_email VARCHAR(255),
      partner_role VARCHAR(50),
      partner_avatar_card_id VARCHAR(50),
      primary_user_email VARCHAR(255),
      partner_user_email VARCHAR(255),
      plan_data TEXT,
      version INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await db`ALTER TABLE weddings ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0;`;

  await db`
    CREATE TABLE IF NOT EXISTS couple_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user1_email VARCHAR(255) NOT NULL,
      user2_email VARCHAR(255) NOT NULL,
      wedding_id UUID NOT NULL REFERENCES weddings(id) ON DELETE CASCADE,
      status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
      unpaired_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await db`
    CREATE TABLE IF NOT EXISTS rate_limits (
      key VARCHAR(255) PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 1,
      reset_at TIMESTAMPTZ NOT NULL
    );
  `;

  await db`CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users (LOWER(email));`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_lower_primary ON weddings (LOWER(primary_user_email), updated_at DESC);`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_lower_partner_user ON weddings (LOWER(partner_user_email));`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_lower_partner ON weddings (LOWER(partner_email));`;
  await db`DROP INDEX IF EXISTS idx_weddings_lower_slug;`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_upper_invite_code ON weddings (UPPER(invite_code));`;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_lower_users ON couple_history (LOWER(user1_email), LOWER(user2_email), status);`;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_wedding_id ON couple_history (wedding_id);`;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_active_wedding ON couple_history (wedding_id) WHERE status = 'ACTIVE';`;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_active_user1 ON couple_history (LOWER(user1_email), updated_at DESC) WHERE status = 'ACTIVE';`;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_active_user2 ON couple_history (LOWER(user2_email), updated_at DESC) WHERE status = 'ACTIVE';`;
  await db`CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits (reset_at);`;
  await db`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_weddings_unique_lower_slug
    ON weddings (LOWER(slug))
    WHERE slug IS NOT NULL AND slug != '';
  `;
  await db`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_weddings_unique_solo_primary
    ON weddings (LOWER(primary_user_email))
    WHERE primary_user_email IS NOT NULL AND primary_user_email != ''
      AND (is_partner_connected = FALSE OR is_partner_connected IS NULL);
  `;
}
