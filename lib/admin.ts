import { notFound } from "next/navigation";
import { adminClient, userClient } from "@/lib/supabase";
export async function requireAdmin() {
  const { data: { user } } = await (await userClient()).auth.getUser();
  if (!user) notFound();
  const db = adminClient();
  const { data } = await db.from("profiles").select("role,suspended").eq("id", user.id).single();
  if (!data || data.suspended || !["admin", "super_admin"].includes(data.role)) notFound();
  return { db, userId: user.id };
}
