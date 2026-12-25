import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicInvitationBySlug } from "@/server/wedding/public-view";
import { InvitationClient } from "@/components/public/invitation-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicInvitationBySlug(slug);
  if (!data?.exists || !data.wedding) {
    return { title: "Undangan Tidak Ditemukan — HajatKita" };
  }
  const title =
    [data.wedding.groomName, data.wedding.brideName].filter(Boolean).join(" & ") ||
    data.wedding.title;
  return {
    title: `Undangan Pernikahan ${title}`,
    description: `Konfirmasi kehadiran (RSVP) untuk pernikahan ${title}.`,
  };
}

export default async function PublicInvitationPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicInvitationBySlug(slug);
  if (!data || !data.exists || !data.wedding) {
    notFound();
  }
  return <InvitationClient initialData={data} slug={slug} />;
}
