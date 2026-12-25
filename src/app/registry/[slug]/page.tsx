import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicRegistryBySlug } from "@/server/wedding/public-view";
import { RegistryClient } from "@/components/public/registry-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicRegistryBySlug(slug);
  if (!data?.exists || !data.wedding) {
    return { title: "Daftar Kado Tidak Ditemukan — HajatKita" };
  }
  const title = [data.wedding.groomName, data.wedding.brideName].filter(Boolean).join(" & ");
  return {
    title: `Daftar Kado ${title || "Pernikahan"} — HajatKita`,
    description: "Pilih kado pernikahan yang tersedia untuk kedua mempelai.",
  };
}

export default async function PublicRegistryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicRegistryBySlug(slug);
  if (!data || !data.exists || !data.wedding) {
    notFound();
  }
  return <RegistryClient initialData={data} slug={slug} />;
}
