import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (all) => {
        all.forEach((c) => req.cookies.set(c.name, c.value));
        res = NextResponse.next({ request: req });
        all.forEach((c) => res.cookies.set(c.name, c.value, c.options));
      },
    },
  });
  const { data } = await db.auth.getUser();
  return data.user ? res : NextResponse.redirect(new URL("/login", req.url));
}
export const config = { matcher: ["/dashboard/:path*"] };
