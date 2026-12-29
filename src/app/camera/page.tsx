import type { Metadata } from "next";
import { GuestCameraStudio } from "@/components/camera/guest-camera-studio";

export const metadata: Metadata = {
  title: "Kamera Tamu — HajatKita",
  description:
    "Abadikan momen candid pernikahan dengan filter film real-time & simpan langsung ke Google Drive acara.",
};

export default function GuestCameraPage() {
  return <GuestCameraStudio />;
}
