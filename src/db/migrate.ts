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
      is_partner_connected BOOLEAN NOT NULL DEFAULT FALSE,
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
  await db`UPDATE weddings SET is_partner_connected = FALSE WHERE is_partner_connected IS NULL;`;
  await db`ALTER TABLE weddings ALTER COLUMN is_partner_connected SET DEFAULT FALSE;`;
  await db`ALTER TABLE weddings ALTER COLUMN is_partner_connected SET NOT NULL;`;
  await db`
    UPDATE weddings SET
      is_partner_connected = FALSE,
      partner_name = NULL,
      partner_email = NULL,
      partner_user_email = NULL,
      partner_role = NULL,
      partner_avatar_card_id = NULL,
      updated_at = NOW()
    WHERE primary_user_email IS NOT NULL
      AND partner_user_email IS NOT NULL
      AND LOWER(primary_user_email) = LOWER(partner_user_email);
  `;
  await db`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_weddings_no_self_pair'
      ) THEN
        ALTER TABLE weddings
          ADD CONSTRAINT chk_weddings_no_self_pair
          CHECK (
            partner_user_email IS NULL
            OR primary_user_email IS NULL
            OR LOWER(partner_user_email) != LOWER(primary_user_email)
          );
      END IF;
    END $$;
  `;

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

  await db`DROP INDEX IF EXISTS idx_users_lower_email;`;
  await db`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_unique_lower_email ON users (LOWER(email));`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_lower_primary ON weddings (LOWER(primary_user_email), updated_at DESC);`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_lower_partner_user ON weddings (LOWER(partner_user_email));`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_lower_partner ON weddings (LOWER(partner_email));`;
  await db`DROP INDEX IF EXISTS idx_weddings_lower_slug;`;
  await db`CREATE INDEX IF NOT EXISTS idx_weddings_upper_invite_code ON weddings (UPPER(invite_code));`;
  await db`
    WITH ranked AS (
      SELECT id,
        ROW_NUMBER() OVER (PARTITION BY wedding_id ORDER BY updated_at DESC, id ASC) AS rn
      FROM couple_history
      WHERE status = 'ACTIVE'
    )
    UPDATE couple_history SET status = 'UNPAIRED', unpaired_at = NOW(), updated_at = NOW()
    WHERE id IN (SELECT id FROM ranked WHERE rn > 1);
  `;
  await db`
    WITH ranked_u1 AS (
      SELECT id,
        ROW_NUMBER() OVER (PARTITION BY LOWER(user1_email) ORDER BY updated_at DESC, id ASC) AS rn
      FROM couple_history
      WHERE status = 'ACTIVE'
    )
    UPDATE couple_history SET status = 'UNPAIRED', unpaired_at = NOW(), updated_at = NOW()
    WHERE id IN (SELECT id FROM ranked_u1 WHERE rn > 1);
  `;
  await db`
    WITH ranked_u2 AS (
      SELECT id,
        ROW_NUMBER() OVER (PARTITION BY LOWER(user2_email) ORDER BY updated_at DESC, id ASC) AS rn
      FROM couple_history
      WHERE status = 'ACTIVE'
    )
    UPDATE couple_history SET status = 'UNPAIRED', unpaired_at = NOW(), updated_at = NOW()
    WHERE id IN (SELECT id FROM ranked_u2 WHERE rn > 1);
  `;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_lower_users ON couple_history (LOWER(user1_email), LOWER(user2_email), status);`;
  await db`CREATE INDEX IF NOT EXISTS idx_couple_history_wedding_id ON couple_history (wedding_id);`;
  await db`DROP INDEX IF EXISTS idx_couple_history_active_wedding;`;
  await db`DROP INDEX IF EXISTS idx_couple_history_active_user1;`;
  await db`DROP INDEX IF EXISTS idx_couple_history_active_user2;`;
  await db`CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_history_unique_active_wedding ON couple_history (wedding_id) WHERE status = 'ACTIVE';`;
  await db`CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_history_unique_active_user1 ON couple_history (LOWER(user1_email)) WHERE status = 'ACTIVE';`;
  await db`CREATE UNIQUE INDEX IF NOT EXISTS idx_couple_history_unique_active_user2 ON couple_history (LOWER(user2_email)) WHERE status = 'ACTIVE';`;
  await db`CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits (reset_at);`;
  await db`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_weddings_unique_lower_slug
    ON weddings (LOWER(slug))
    WHERE slug IS NOT NULL AND slug != '';
  `;
  await db`DROP INDEX IF EXISTS idx_weddings_unique_solo_primary;`;
  await db`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_weddings_unique_solo_primary
    ON weddings (LOWER(primary_user_email))
    WHERE primary_user_email IS NOT NULL AND primary_user_email != ''
      AND is_partner_connected = FALSE;
  `;

  await db`
    CREATE TABLE IF NOT EXISTS drive_connections (
      id VARCHAR(64) PRIMARY KEY,
      folder_id VARCHAR(128) NOT NULL,
      folder_name VARCHAR(255),
      connected_email VARCHAR(255),
      encrypted_refresh_token TEXT NOT NULL,
      connected_by_email VARCHAR(255),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await db`
    CREATE TABLE IF NOT EXISTS guest_camera_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      session_hash VARCHAR(64) UNIQUE NOT NULL,
      guest_name VARCHAR(80),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_camera_sessions_last_seen ON guest_camera_sessions (last_seen_at);`;

  await db`
    CREATE TABLE IF NOT EXISTS guest_media_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      session_id UUID NOT NULL REFERENCES guest_camera_sessions(id) ON DELETE CASCADE,
      media_type VARCHAR(16) NOT NULL CHECK (media_type IN ('photo', 'video')),
      status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'uploaded', 'deleted')),
      drive_file_id VARCHAR(128),
      drive_web_view_link TEXT,
      file_name VARCHAR(255) NOT NULL,
      mime_type VARCHAR(100) NOT NULL,
      byte_size INTEGER NOT NULL DEFAULT 0,
      filter_preset VARCHAR(40) NOT NULL DEFAULT 'asli',
      guest_name VARCHAR(80),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      deleted_at TIMESTAMPTZ
    );
  `;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_media_session_status_type ON guest_media_items (session_id, status, media_type);`;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_media_created_at ON guest_media_items (created_at DESC);`;
  await db`DROP INDEX IF EXISTS idx_guest_media_drive_file_id;`;
  await db`CREATE UNIQUE INDEX IF NOT EXISTS idx_guest_media_unique_drive_file_id ON guest_media_items (drive_file_id) WHERE drive_file_id IS NOT NULL;`;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_media_uploaded_created ON guest_media_items (created_at DESC) WHERE status = 'uploaded';`;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_media_session_uploaded_created ON guest_media_items (session_id, created_at DESC) WHERE status = 'uploaded';`;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_media_uploaded_stats ON guest_media_items (media_type, session_id) WHERE status = 'uploaded';`;
  await db`CREATE INDEX IF NOT EXISTS idx_guest_media_session_active_quota ON guest_media_items (session_id, media_type, created_at DESC) WHERE status IN ('uploaded', 'pending');`;
}
