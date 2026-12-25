import { getSql, type DbRow } from "@/db";

export interface CoupleMemberInfo {
  name: string;
  role: "GROOM" | "BRIDE";
  email: string;
  avatarCardId: string;
}

export interface FormattedWeddingDto {
  id: string;
  title: string;
  groomName: string;
  brideName: string;
  weddingDate: string;
  city: string;
  targetBudget: number;
  currentSavings: number;
  inviteCode: string;
  slug: string;
  venueName: string;
  venueAddress: string;
  maharDetails: string;
  waliNikah: string;
  penghulu: string;
  saksiNikah: string;
  isPartnerConnected: boolean;
  primaryUserEmail: string;
  partnerUserEmail: string;
  version: number;
  partnerInfo?: CoupleMemberInfo;
  couple?: {
    user1: CoupleMemberInfo;
    user2: CoupleMemberInfo;
  };
}

export interface FormattedUserDto {
  id: string;
  name: string;
  nickname: string;
  email: string;
  image?: string;
  avatarCardId: string;
  role: "GROOM" | "BRIDE";
  phone: string;
  bio: string;
}

export function formatUserRow(u: DbRow): FormattedUserDto {
  const role = u.role === "BRIDE" ? "BRIDE" : "GROOM";
  const name = String(u.name || "Calon Pengantin");
  return {
    id: String(u.id || ""),
    name,
    nickname: String(u.nickname || name.split(" ")[0] || "Saya"),
    email: String(u.email || "").toLowerCase().trim(),
    image: u.image ? String(u.image) : undefined,
    avatarCardId: String(u.avatar_card_id || (role === "BRIDE" ? "cat-princess" : "cat-prince")),
    role,
    phone: String(u.phone || ""),
    bio: String(u.bio || ""),
  };
}

export function buildWeddingDto(
  weddingRow: DbRow,
  requesterEmail: string,
  user1Row: DbRow | null,
  user2Row: DbRow | null,
  isConnected: boolean
): FormattedWeddingDto {
  const user1Email = String(weddingRow.primary_user_email || "").toLowerCase().trim();
  const user2Email = String(weddingRow.partner_user_email || weddingRow.partner_email || "").toLowerCase().trim();

  const u1Role: "GROOM" | "BRIDE" =
    user1Row?.role === "BRIDE"
      ? "BRIDE"
      : user1Row?.role === "GROOM"
      ? "GROOM"
      : weddingRow.partner_role === "GROOM"
      ? "BRIDE"
      : "GROOM";
  const u1Name = String(
    user1Row?.name ||
      (u1Role === "GROOM" ? weddingRow.groom_name : weddingRow.bride_name) ||
      (u1Role === "GROOM" ? "Calon Suami" : "Calon Istri")
  );
  const user1Info: CoupleMemberInfo = {
    name: u1Name,
    role: u1Role,
    email: user1Email,
    avatarCardId: String(user1Row?.avatar_card_id || (u1Role === "GROOM" ? "cat-prince" : "cat-princess")),
  };

  const u2Role: "GROOM" | "BRIDE" =
    user2Row?.role === "GROOM" || user2Row?.role === "BRIDE"
      ? user2Row.role
      : weddingRow.partner_role === "GROOM" || weddingRow.partner_role === "BRIDE"
      ? weddingRow.partner_role
      : u1Role === "GROOM"
      ? "BRIDE"
      : "GROOM";
  const u2Name = String(
    user2Row?.name ||
      weddingRow.partner_name ||
      (u2Role === "GROOM" ? weddingRow.groom_name : weddingRow.bride_name) ||
      (u2Role === "GROOM" ? "Calon Suami" : "Calon Istri")
  );
  const user2Info: CoupleMemberInfo = {
    name: u2Name,
    role: u2Role,
    email: user2Email,
    avatarCardId: String(user2Row?.avatar_card_id || (u2Role === "GROOM" ? "cat-prince" : "cat-princess")),
  };

  const cleanReq = requesterEmail.toLowerCase().trim();
  const partnerInfo = isConnected
    ? cleanReq && cleanReq === user2Email
      ? user1Info
      : user2Info
    : undefined;

  const rawGroom = String(weddingRow.groom_name || "");
  const rawBride = String(weddingRow.bride_name || "");
  const isCorruptedSameName =
    Boolean(rawGroom && rawBride) && rawGroom.trim().toLowerCase() === rawBride.trim().toLowerCase();

  const groomFromUsers = user1Info.role === "GROOM" ? user1Info.name : user2Info.role === "GROOM" ? user2Info.name : "";
  const brideFromUsers = user1Info.role === "BRIDE" ? user1Info.name : user2Info.role === "BRIDE" ? user2Info.name : "";

  return {
    id: String(weddingRow.id || ""),
    title: String(weddingRow.title || "Pernikahan Kita"),
    groomName: (!isCorruptedSameName && rawGroom) || groomFromUsers || rawGroom,
    brideName: (!isCorruptedSameName && rawBride) || brideFromUsers || rawBride,
    weddingDate: String(weddingRow.wedding_date || ""),
    city: String(weddingRow.city || ""),
    targetBudget: parseFloat(String(weddingRow.target_budget ?? "0")) || 0,
    currentSavings: parseFloat(String(weddingRow.current_savings ?? "0")) || 0,
    inviteCode: String(weddingRow.invite_code || ""),
    slug: String(weddingRow.slug || ""),
    venueName: String(weddingRow.venue_name || ""),
    venueAddress: String(weddingRow.venue_address || ""),
    maharDetails: String(weddingRow.mahar_details || ""),
    waliNikah: String(weddingRow.wali_nikah || ""),
    penghulu: String(weddingRow.penghulu || ""),
    saksiNikah: String(weddingRow.saksi_nikah || ""),
    isPartnerConnected: isConnected,
    primaryUserEmail: user1Email,
    partnerUserEmail: user2Email,
    version: Number(weddingRow.version ?? 0),
    partnerInfo,
    couple: isConnected ? { user1: user1Info, user2: user2Info } : undefined,
  };
}

export function buildWeakEtag(
  weddingId: string,
  version: number,
  inviteCode: string,
  isConnected: boolean,
  userUpdatedEpoch: number,
  partnerUpdatedEpoch = 0
): string {
  return `W/"${weddingId}:v${version}:${inviteCode}:${isConnected ? 1 : 0}:${userUpdatedEpoch}:${partnerUpdatedEpoch}"`;
}

export function toEpoch(value: unknown): number {
  if (!value) return 0;
  const ms = new Date(String(value)).getTime();
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
}

export async function fetchCoupleRows(weddingRow: DbRow) {
  const db = getSql()!;
  const coupleHistoryRows = await db`
    SELECT * FROM couple_history
    WHERE wedding_id = ${weddingRow.id}::uuid AND status = 'ACTIVE'
    ORDER BY updated_at DESC, id ASC LIMIT 1
  `;
  const historyRecord = coupleHistoryRows.length > 0 ? coupleHistoryRows[0] : null;
  const isConnected = Boolean(weddingRow.is_partner_connected || historyRecord);

  const user1Email = String(weddingRow.primary_user_email || historyRecord?.user1_email || "")
    .toLowerCase()
    .trim();
  const user2Email = isConnected
    ? String(
        weddingRow.partner_user_email || weddingRow.partner_email || historyRecord?.user2_email || ""
      )
        .toLowerCase()
        .trim()
    : "";

  const emails = Array.from(new Set([user1Email, user2Email].filter(Boolean)));
  let user1Row: DbRow | null = null;
  let user2Row: DbRow | null = null;
  if (emails.length > 0) {
    const rows = await db`
      SELECT * FROM users WHERE LOWER(email) = ANY(${emails}::text[])
    `;
    for (const row of rows) {
      const e = String(row.email || "").toLowerCase().trim();
      if (e === user1Email) user1Row = row;
      if (e === user2Email) user2Row = row;
    }
  }

  return { isConnected, historyRecord, user1Email, user2Email, user1Row, user2Row };
}
