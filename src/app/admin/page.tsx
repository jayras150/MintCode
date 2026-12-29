import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminConsole } from "@/components/admin-console";
import { requireAdminOrNull } from "@/lib/admin-guard";

export const metadata: Metadata = {
  title: "Internal Console",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await requireAdminOrNull();
  if (!admin) {
    notFound();
  }

  return <AdminConsole />;
}
