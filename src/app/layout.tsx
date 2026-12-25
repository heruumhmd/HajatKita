import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Playfair_Display, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { FeedbackProvider } from "@/components/ui/feedback-provider";
import { AuthSessionProvider } from "@/components/auth/session-provider";
import { WeddingProvider } from "@/context/wedding-context";
import { AppShell } from "@/components/layout/app-shell";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Hajat Kita - Perencana Pernikahan Kolaboratif",
  description:
    "Platform perencana pernikahan kolaboratif Indonesia. Kelola target tabungan, anggaran, checklist KUA, seserahan, tamu, dan sinkronisasi dengan pasangan Anda.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${playfairDisplay.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#FAF8F5] text-[#1C1917] antialiased font-sans">
        <FeedbackProvider>
          <AuthSessionProvider>
            <WeddingProvider>
              <AppShell>{children}</AppShell>
            </WeddingProvider>
          </AuthSessionProvider>
        </FeedbackProvider>
      </body>
    </html>
  );
}
