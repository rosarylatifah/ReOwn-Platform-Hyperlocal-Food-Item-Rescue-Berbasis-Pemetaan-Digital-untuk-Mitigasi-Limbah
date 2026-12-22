import { checkCode } from "@/lib/resetCode";

export async function POST(req) {
  const body = await req.json().catch(() => null);
  const id = await checkCode(
    String(body?.email || "").trim().toLowerCase(),
    String(body?.code || ""),
    body?.admin === true
  );
  return id
    ? Response.json({ ok: true })
    : Response.json({ error: "Kode salah atau kedaluwarsa." }, { status: 400 });
}