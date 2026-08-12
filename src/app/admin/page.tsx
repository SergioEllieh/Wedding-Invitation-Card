import { redirect } from "next/navigation";

import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { requireAdmin } from "@/lib/supabase/server";

export default async function AdminPage() {
  const admin = await requireAdmin();

  if (!admin) {
    redirect("/admin/login");
  }

  return <AdminDashboard />;
}
