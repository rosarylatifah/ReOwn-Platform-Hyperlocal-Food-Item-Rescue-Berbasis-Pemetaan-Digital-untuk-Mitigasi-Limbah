let kodeTerakhir = ""; // disimpan di memori halaman, bukan di storage

async function post(path, data) {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const body = await res.json().catch(() => ({}));
    return res.ok ? { ok: true } : { ok: false, error: body.error || "Terjadi kesalahan. Coba lagi." };
  } catch {
    return { ok: false, error: "Tidak bisa terhubung ke server." };
  }
}

export const requestReset = (email, role) =>
  post("/api/auth/reset/request", { email, admin: role === "admin" });

export async function verifyCode(email, code, role) {
  const res = await post("/api/auth/reset/verify", { email, code, admin: role === "admin" });
  if (res.ok) kodeTerakhir = code;
  return res;
}

export async function setNewPassword(email, role, password) {
  const res = await post("/api/auth/reset/confirm", {
    email, code: kodeTerakhir, password, admin: role === "admin",
  });
  if (res.ok) kodeTerakhir = "";
  return res;
}