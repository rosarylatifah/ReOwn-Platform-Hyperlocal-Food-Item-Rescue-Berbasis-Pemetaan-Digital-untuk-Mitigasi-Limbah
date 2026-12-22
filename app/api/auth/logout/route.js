import { NextResponse } from "next/server";

export async function POST(req) {
  const res = NextResponse.json({ ok: true });
  const isAdmin = new URL(req.url).searchParams.has("admin");
  res.cookies.delete(isAdmin ? "admin_session" : "session");
  return res;
}