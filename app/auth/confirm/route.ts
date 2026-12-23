import { NextResponse } from "next/server";
import { userClient } from "@/lib/supabase";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const code = q.get("code");
  const next = q.get("next") === "/reset" ? "/reset" : "/dashboard"; // fixed list: no open redirect
  const ok = code && !(await (await userClient()).auth.exchangeCodeForSession(code)).error;
  return NextResponse.redirect(new URL(ok ? next : "/login?msg=Link+invalid+or+expired", process.env.APP_URL));
}
