import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

export async function POST(req) {
  const isAdmin = new URL(req.url).searchParams.has("admin");
  if (!isAdmin) {
    const user = await getUser();
    if (user) await db.execute("DELETE FROM user_sessions WHERE id = ?", [user.sid]);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(isAdmin ? "admin_session" : "session");
  return res;
}