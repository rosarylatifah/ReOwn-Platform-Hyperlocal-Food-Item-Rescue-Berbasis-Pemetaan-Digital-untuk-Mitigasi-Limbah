import path from "path";

export const CHAT_DIR = path.join(process.cwd(), "storage", "chat");
export const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

const TYPES = [
  { ext: "jpg", ok: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", ok: (b) => b.length > 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: "webp", ok: (b) => b.length > 12 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
];

// Jenis file dicek dari isinya, bukan dari namanya
export const detectImage = (buf) => TYPES.find((t) => t.ok(buf));