import type { Metadata, Viewport } from "next";
import { QueryProvider } from "@/lib/query-provider";
import { Navbar } from "@/components/Navbar";
import { ProfileGate } from "@/components/auth/ProfileGate";
import "./globals.css";

export const metadata: Metadata = {
  title: "TattooLab — Busque e experimente tatuagens",
  description: "Descubra tatuagens por categoria, estilo e arte e experimente na foto do seu corpo antes de tatuar de verdade.",
};

// Largura do dispositivo e zoom inicial 1. NÃO bloqueamos o zoom do usuário (acessibilidade).
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-surface font-sans text-ink antialiased">
        <QueryProvider>
          <ProfileGate />
          <Navbar />
          <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
        </QueryProvider>
      </body>
    </html>
  );
}
