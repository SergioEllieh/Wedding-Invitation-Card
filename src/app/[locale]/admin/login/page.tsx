import { redirect } from "next/navigation";

import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { requireAdmin } from "@/lib/supabase/server";

export default async function LocaleAdminLoginPage() {
  const admin = await requireAdmin();

  if (admin) {
    redirect("/admin");
  }

  return <AdminLoginForm />;
}