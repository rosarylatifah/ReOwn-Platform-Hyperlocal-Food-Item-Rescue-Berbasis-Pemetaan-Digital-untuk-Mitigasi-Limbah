import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getUser } from "@/lib/session";

const TYPES = [
  { ext: "jpg", ok: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", ok: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: "webp", ok: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
];

export async function POST(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Belum masuk." }, { status: 401 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") {
    return Response.json({ error: "File tidak ada." }, { status: 400 });
  }
  if (file.size > 2 * 1024 * 1024) {
    return Response.json({ error: "Ukuran foto maksimal 2 MB." }, { status: 413 });
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const type = TYPES.find((t) => t.ok(buf));
  if (!type) return Response.json({ error: "Hanya JPG, PNG, atau WEBP." }, { status: 400 });

  const name = randomBytes(16).toString("hex") + "." + type.ext;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  return Response.json({ url: "/uploads/" + name }, { status: 201 });
}