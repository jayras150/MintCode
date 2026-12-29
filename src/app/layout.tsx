import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/navbar";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MintCode — AI Full-Stack Web & Mobile App Builder",
  description:
    "Bangun aplikasi web modern dan mobile Android/iOS (Expo) dari prompt teks dengan preview live terisolasi, riwayat versi, dan deploy 1-klik.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
