import { NextResponse, type NextRequest } from "next/server";
import { asVisitor, claim, oldGuest } from "../../../lib/supabase.ts";

// Google, "confirm your email" and "reset password" links all come back here.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = searchParams.get("next") === "/password" ? "/password" : "/documents";
  const code = searchParams.get("code");
  if (code) {
    const guest = await oldGuest();
    const { data, error } = await (await asVisitor()).auth.exchangeCodeForSession(code);
    if (!error) {
      await claim(guest, data.user.id);
      return NextResponse.redirect(origin + next);
    }
    console.error("sign-in link failed:", error.code);
  }
  return NextResponse.redirect(`${origin}/signin?problem=link`);
}
