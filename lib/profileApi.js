import { writeRoleProfilePatch } from "@/lib/profileStorage";

const notifyUpdated = (email) =>
  window.dispatchEvent(
    new CustomEvent("reown:profile-updated", { detail: { email: email.toLowerCase() } })
  );

// Ambil profil dari database lalu salin ke penyimpanan lokal yang sudah dipakai tampilan
export async function loadProfiles(email) {
  try {
    const res = await fetch("/api/profile", { cache: "no-store" });
    if (!res.ok) return;
    const { pembeli: b, penjual: s } = await res.json();

    if (b) {
      writeRoleProfilePatch(email, "buyer", {
        name: b.nama,
        phone: b.telepon || "",
        address: b.alamat || "",
        ...(b.avatar && { avatar: b.avatar }),
      }, {});
    }
    if (s) {
      writeRoleProfilePatch(email, "seller", {
        storeName: s.nama,
        storePhone: s.telepon || "",
        storeAddress: s.alamat || "",
        storeBio: s.bio || "",
        ...(s.avatar && { storeLogo: s.avatar }),
        storeLat: s.lat,
        storeLng: s.lng,
        storeAnchorLat: s.anchor_lat,
        storeAnchorLng: s.anchor_lng,
        sellerSetupCompleted: true,
        storeBanner: s.banner || "",
        showPhone: !!s.show_phone,
        showAddress: !!s.show_address,
        showLocation: !!s.show_location,
      }, {});
    }
    if (b || s) notifyUpdated(email);
  } catch {}
}

async function uploadIfNew(image) {
  if (!image?.startsWith("data:")) return image;
  const form = new FormData();
  form.append("file", await (await fetch(image)).blob(), "foto.jpg");
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Gagal mengunggah foto.");
  return data.url;
}

export async function saveProfile(email, role, data) {
  try {
    const avatar = await uploadIfNew(data.avatar);
    const banner = await uploadIfNew(data.banner);
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, role, avatar, banner }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || "Gagal menyimpan profil.");
    }
    // ganti foto base64 di penyimpanan lokal dengan URL hasil unggah
    if (avatar !== data.avatar || banner !== data.banner) {
      const isBuyer = role === "pembeli";
      writeRoleProfilePatch(email, isBuyer ? "buyer" : "seller",
        isBuyer ? { avatar } : { storeLogo: avatar, storeBanner: banner }, {});
      notifyUpdated(email);
    }
  } catch (e) {
    alert(e.message);
  }
}