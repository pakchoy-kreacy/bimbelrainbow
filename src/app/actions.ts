"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getDb } from "@/db";
import { AuthError, gantiPinSendiri, loginStaf, masukOrtu, type SessionUser } from "@/lib/auth-core";
import { bacaExcel } from "@/lib/excel";
import * as d from "@/lib/data";
import { endSession, homeFor, ingatAnak, requireUser, startSession } from "@/lib/session";
import { hapusFile, simpanBukti, simpanFile } from "@/lib/storage";
import { idAdmin, idOrtu, idOrtuMurid, idTutorKelas, kirimPush } from "@/lib/push";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(f.get(k));

function balik(path: string, kind: "msg" | "err", text: string): never {
  const [url, hash] = path.split("#");
  const sep = url.includes("?") ? "&" : "?";
  redirect(`${url}${sep}${kind}=${encodeURIComponent(text)}${hash ? `#${hash}` : ""}`);
}

/** Jalankan aksi; pesan galat aturan/akses ditampilkan ke pengguna, galat lain dilempar. */
async function jalankan(
  back: string, roles: SessionUser["role"][],
  fn: (u: SessionUser, db: ReturnType<typeof getDb>) => Promise<string | void>,
): Promise<never> {
  const u = await requireUser(...roles);
  if (u.intip) balik(back, "err", "Mode cek hanya untuk melihat. Data tidak bisa diubah.");
  let pesan: string;
  try {
    pesan = (await fn(u, getDb())) ?? "Tersimpan.";
  } catch (e) {
    if (e instanceof d.AccessError || e instanceof d.RuleError || e instanceof AuthError) balik(back, "err", e.message);
    throw e;
  }
  balik(back, "msg", pesan);
}

// ---------- Login ----------

export async function loginAction(f: FormData) {
  const peran = str(f, "peran") === "staf" ? "staf" : "ortu";
  const back = `/login?peran=${peran}`;
  let user: SessionUser;
  try {
    user = peran === "staf"
      ? await loginStaf(getDb(), str(f, "nama"), str(f, "pin"))
      : await masukOrtu(getDb(), num(f, "anak"));
  } catch (e) {
    if (e instanceof AuthError) balik(back, "err", e.message);
    throw e;
  }
  await startSession(user);
  if (user.role === "ortu") await ingatAnak(num(f, "anak"));
  redirect(user.wajibGantiPin ? "/ganti-pin" : homeFor(user.role));
}

export async function gantiPinAction(f: FormData) {
  const u = await requireUser("tutor", "admin");
  if (u.intip) balik(homeFor(u.role), "err", "Mode cek tidak bisa mengganti PIN.");
  if (str(f, "pinBaru") !== str(f, "pinBaru2")) balik("/ganti-pin", "err", "PIN baru dan ulangi PIN tidak sama.");
  try {
    const sesiVersi = await gantiPinSendiri(getDb(), u.id, str(f, "pinLama"), str(f, "pinBaru"));
    await startSession({ ...u, wajibGantiPin: false, sesiVersi });
  } catch (e) {
    if (e instanceof AuthError) balik("/ganti-pin", "err", e.message);
    throw e;
  }
  balik(homeFor(u.role), "msg", "PIN berhasil diganti.");
}

export async function keluarAction() {
  await endSession();
  redirect("/login");
}

// ---------- Tutor ----------

export async function absensiAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  const tanggal = str(f, "tanggal") || d.hariIni();
  await jalankan(`/tutor/kelas/${kelasId}?tgl=${tanggal}`, ["tutor", "admin"], async (u, db) => {
    if (str(f, "aksi") === "hapus") { await d.hapusAbsensi(db, u, kelasId, tanggal); return "Absensi tanggal ini dihapus."; }
    const entri = [...f.entries()]
      .filter(([k]) => k.startsWith("status_"))
      .map(([k, v]) => ({ muridId: Number(k.slice(7)), status: String(v) as "hadir" | "izin" | "sakit" | "alfa" }));
    await d.simpanAbsensi(db, u, kelasId, tanggal, entri);
    return `Absensi ${entri.length} murid tersimpan.`;
  });
}

export async function nilaiAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  await jalankan(`/tutor/kelas/${kelasId}?buka=${num(f, "muridId")}`, ["tutor", "admin"], async (u, db) => {
    await d.simpanNilai(db, u, {
      muridId: num(f, "muridId"), judul: str(f, "judul") || "Tes", tanggal: d.hariIni(), nilai: num(f, "nilai"),
      levelId: num(f, "levelId") > 0 ? num(f, "levelId") : null,
    });
    return "Nilai tersimpan.";
  });
}

export async function modulAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  await jalankan(`/tutor/kelas/${kelasId}?buka=${num(f, "muridId")}`, ["tutor", "admin"], async (u, db) => {
    await d.tandaiModulSelesai(db, u, num(f, "muridId"), num(f, "modulId"));
    return "Modul ditandai selesai.";
  });
}

export async function putuskanIzinAction(f: FormData) {
  await jalankan("/persetujuan", ["tutor", "admin"], async (u, db) => {
    const setuju = str(f, "keputusan") === "setuju";
    const iz = await d.putuskanIzin(db, u, num(f, "id"), setuju);
    const m = await d.getMurid(db, { ...u, role: "admin" }, iz.muridId);
    after(async () => kirimPush(db, await idOrtuMurid(db, iz.muridId), {
      judul: `Izin ${m.nama} ${setuju ? "disetujui" : "ditolak"}`, isi: `${iz.jenis === "sakit" ? "Sakit" : "Izin"} tanggal ${iz.tanggal}`, url: `/izin?anak=${iz.muridId}`,
    }));
    return setuju ? "Izin disetujui." : "Izin ditolak.";
  });
}

// ---------- Orang tua ----------

export async function ajukanIzinAction(f: FormData) {
  const anak = num(f, "muridId");
  await jalankan(`/izin?anak=${anak}`, ["ortu"], async (u, db) => {
    const jenis = str(f, "jenis") === "sakit" ? "sakit" : "izin";
    await d.ajukanIzin(db, u, {
      muridId: anak, kelasId: num(f, "kelasId"), tanggal: str(f, "tanggal"), jenis, alasan: str(f, "alasan"),
    });
    const m = await d.getMurid(db, u, anak);
    after(async () => kirimPush(db, await idTutorKelas(db, num(f, "kelasId")), {
      judul: `Pengajuan ${jenis}: ${m.nama}`, isi: `Tanggal ${str(f, "tanggal")} · ${str(f, "alasan")}`, url: "/persetujuan",
    }));
    return "Pengajuan terkirim, menunggu persetujuan tutor.";
  });
}

const TIPE: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function buktiAction(f: FormData) {
  const anak = num(f, "anak");
  await jalankan(`/spp?anak=${anak}`, ["ortu"], async (u, db) => {
    const file = f.get("bukti");
    if (!(file instanceof File) || file.size === 0) throw new d.RuleError("Pilih foto bukti pembayaran.");
    const ext = TIPE[file.type];
    if (!ext) throw new d.RuleError("Bukti harus berupa foto (JPG, PNG, atau WebP).");
    if (file.size > 5 * 1024 * 1024) throw new d.RuleError("Ukuran foto maksimal 5 MB.");
    const nama = `${randomUUID()}.${ext}`;
    // Cek hak akses dulu sebelum menulis file.
    await d.listTagihan(db, u, anak);
    await simpanBukti(nama, Buffer.from(await file.arrayBuffer()), file.type);
    await d.unggahBukti(db, u, num(f, "tagihanId"), nama);
    const m = await d.getMurid(db, u, anak);
    after(async () => kirimPush(db, await idAdmin(db, u.cabangId), { judul: `Bukti bayar SPP: ${m.nama}`, isi: "Cek lalu tandai lunas.", url: "/admin/verifikasi" }));
    return "Bukti terkirim, menunggu verifikasi admin.";
  });
}

// ---------- Pengumuman ----------

export async function pengumumanAction(f: FormData) {
  await jalankan("/pengumuman", ["tutor", "admin"], async (u, db) => {
    const k = num(f, "kelasId");
    await d.buatPengumuman(db, u, { judul: str(f, "judul"), isi: str(f, "isi"), kelasId: k > 0 ? k : null });
    after(async () => kirimPush(db, await idOrtu(db, u.cabangId, k > 0 ? k : null), { judul: `Pengumuman: ${str(f, "judul")}`, isi: str(f, "isi").slice(0, 120), url: "/pengumuman" }));
    return "Pengumuman terkirim.";
  });
}

export async function bacaAction(f: FormData) {
  await jalankan("/pengumuman", ["ortu", "tutor", "admin"], async (u, db) => {
    await d.tandaiDibaca(db, u, num(f, "id"));
    return "Ditandai sudah dibaca.";
  });
}

// ---------- Admin ----------

export async function buatAkunAction(f: FormData) {
  await jalankan("/admin/akun", ["admin"], async (u, db) => {
    const role = str(f, "role");
    await d.buatAkun(db, u, {
      role: role === "tutor" || role === "admin" ? role : "ortu", nama: str(f, "nama"),
      hp: str(f, "hp") || null, whatsapp: str(f, "whatsapp") || null,
    });
    return `Akun "${str(f, "nama")}" dibuat. PIN awal 123456.`;
  });
}

export async function aturPinAction(f: FormData) {
  await jalankan("/admin/akun", ["admin"], async (u, db) => {
    if (str(f, "aksi") === "reset") {
      await d.aturPin(db, u, num(f, "id"), { pin: "bawaan" });
      return "PIN dikembalikan ke 123456. Pengguna wajib menggantinya saat masuk.";
    }
    const pin = str(f, "pin");
    if (!pin) throw new d.RuleError("Isi PIN baru 6 angka.");
    await d.aturPin(db, u, num(f, "id"), { pin });
    return "PIN diganti. Pengguna diminta membuat PIN sendiri saat masuk.";
  });
}

export async function buatMuridAction(f: FormData) {
  const back = str(f, "kembali") || "/admin/murid";
  await jalankan(back, ["admin", "tutor"], async (u, db) => {
    const k = num(f, "kelasId");
    const nama = str(f, "nama");
    await d.tambahAnak(db, u, { nama, tglLahir: str(f, "tglLahir") || null, kelasId: k > 0 ? k : null, hp: str(f, "hp") || null });
    return `${nama} ditambahkan. Orang tua masuk dengan memilih nama "${nama}".`;
  });
}

export async function jadwalMuridAction(f: FormData) {
  const id = num(f, "id");
  await jalankan(`/admin/murid/jadwal?anak=${id}`, ["admin"], async (u, db) => {
    if (str(f, "aksi") === "ikutSesi") {
      const nama = await d.aturJadwalMurid(db, u, id, []);
      return `Jadwal ${nama} kembali ikut jadwal sesi.`;
    }
    const daftar = f.getAll("pilih").map((i) => ({ hari: num(f, `hari_${i}`), jamMulai: str(f, `mulai_${i}`), jamSelesai: str(f, `selesai_${i}`) }));
    if (!daftar.length) throw new d.RuleError("Centang minimal satu hari les.");
    const nama = await d.aturJadwalMurid(db, u, id, daftar);
    return `Jadwal ${nama} disimpan. Orang tuanya langsung melihat jadwal ini.`;
  });
}

export async function arsipMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    await d.arsipkanMurid(db, u, num(f, "id"));
    return "Murid diarsipkan.";
  });
}

export async function imporAction(f: FormData) {
  const back = str(f, "kembali") || "/admin/murid";
  await jalankan(back, ["admin", "tutor"], async (u, db) => {
    const file = f.get("excel");
    if (!(file instanceof File) || file.size === 0) throw new d.RuleError("Pilih file Excel (.xlsx).");
    if (file.size > 5 * 1024 * 1024) throw new d.RuleError("File maksimal 5 MB.");
    let hasil: Awaited<ReturnType<typeof bacaExcel>>;
    try {
      hasil = await bacaExcel(Buffer.from(await file.arrayBuffer()));
    } catch {
      throw new d.RuleError("File tidak bisa dibaca. Pastikan formatnya .xlsx (Excel).");
    }
    if (hasil.kolomHilang.length) throw new d.RuleError(`Kolom wajib tidak ditemukan: ${hasil.kolomHilang.join(", ")}.`);
    if (!hasil.rows.length) throw new d.RuleError("File tidak berisi data.");
    const r = await d.imporBaris(db, u, hasil.rows);
    const b = r.dibuat;
    const ringkas = `${b.murid} murid ditambahkan${b.kelas ? `, ${b.kelas} kelas baru` : ""}${b.tutor ? `, ${b.tutor} guru baru` : ""}${b.level ? `, ${b.level} level baru` : ""}.`;
    return `Impor selesai: ${ringkas}${r.galat.length ? ` Dilewati: ${r.galat.join(" ")}` : ""}`;
  });
}

export async function buatTagihanAction(f: FormData) {
  await jalankan("/admin/tagihan", ["admin"], async (u, db) => {
    const n = await d.buatTagihan(db, u, {
      periode: str(f, "periode"), jumlah: num(f, "jumlah"), jatuhTempo: str(f, "jatuhTempo"),
    });
    if (n) after(async () => kirimPush(db, await idOrtu(db, u.cabangId, null), { judul: "Tagihan SPP baru", isi: `SPP ${str(f, "periode")} sudah terbit. Bayar lewat QRIS di aplikasi.`, url: "/spp" }));
    return `${n} tagihan dibuat.`;
  });
}

/** Kembali ke bulan & saringan SPP yang sedang dibuka. */
const keSpp = (f: FormData) => {
  const p = new URLSearchParams(["periode", "status", "q"].flatMap((k) => (str(f, k) ? [[k, str(f, k)]] : [])));
  return p.size ? `/admin/tagihan?${p}` : "/admin/tagihan";
};

export async function lunasManualAction(f: FormData) {
  await jalankan(keSpp(f), ["admin"], async (u, db) => {
    await d.tandaiLunasManual(db, u, num(f, "id"));
    return "Ditandai lunas.";
  });
}

export async function verifikasiAction(f: FormData) {
  await jalankan("/admin/verifikasi", ["admin"], async (u, db) => {
    const setuju = str(f, "keputusan") === "setuju";
    const t = await d.verifikasiPembayaran(db, u, num(f, "id"), setuju, str(f, "catatan") || undefined);
    if (t) after(async () => kirimPush(db, await idOrtuMurid(db, t.muridId), {
      judul: setuju ? "Pembayaran SPP lunas" : "Bukti bayar SPP perlu diperbaiki",
      isi: setuju ? `SPP ${t.periode} sudah diterima. Terima kasih.` : `Bukti SPP ${t.periode} ditolak${str(f, "catatan") ? `: ${str(f, "catatan")}` : ""}. Silakan unggah ulang.`,
      url: `/spp?anak=${t.muridId}`,
    }));
    return setuju ? "Pembayaran diverifikasi: lunas." : "Bukti ditolak.";
  });
}

// ---------- Admin: kelas & level ----------

const KL = "/admin/kelas";
/** Kembali ke sesi / level yang tadi dibuka, supaya tidak perlu mencarinya lagi. */
const keSesi = (id: number) => (id > 0 ? `${KL}?buka=${id}#b${id}` : KL);
const keLevel = (id: number) => (id > 0 ? `${KL}?tab=level&buka=${id}#b${id}` : `${KL}?tab=level`);

export async function buatLevelAction(f: FormData) {
  await jalankan(keLevel(0), ["admin"], async (u, db) => {
    await d.buatLevel(db, u, { nama: str(f, "nama"), mapel: str(f, "mapel"), nilaiMin: num(f, "nilaiMin"), hadirMin: num(f, "hadirMin") });
    return "Level ditambahkan.";
  });
}

export async function syaratLevelAction(f: FormData) {
  await jalankan(keLevel(num(f, "id")), ["admin"], async (u, db) => {
    await d.ubahSyaratLevel(db, u, num(f, "id"), { nilaiMin: num(f, "nilaiMin"), hadirMin: num(f, "hadirMin") });
    return "Syarat naik level disimpan.";
  });
}

export async function buatModulAction(f: FormData) {
  await jalankan(keLevel(num(f, "levelId")), ["admin"], async (u, db) => {
    // Bisa beberapa modul sekaligus, satu per baris.
    const nama = str(f, "nama").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (!nama.length) throw new d.RuleError("Nama modul wajib diisi.");
    for (const n of nama) await d.buatModul(db, u, num(f, "levelId"), n);
    return `${nama.length} modul ditambahkan.`;
  });
}

export async function hapusModulAction(f: FormData) {
  await jalankan(keLevel(num(f, "levelId")), ["admin"], async (u, db) => {
    await d.hapusModul(db, u, num(f, "id"));
    return "Modul dihapus.";
  });
}

export async function buatKelasAction(f: FormData) {
  await jalankan(KL, ["admin"], async (u, db) => {
    const lv = num(f, "levelId");
    await d.buatKelas(db, u, { nama: str(f, "nama"), tutorId: num(f, "tutorId"), levelId: lv > 0 ? lv : null });
    return "Sesi ditambahkan.";
  });
}

export async function ubahKelasAction(f: FormData) {
  await jalankan(keSesi(num(f, "id")), ["admin"], async (u, db) => {
    const lv = num(f, "levelId");
    await d.ubahKelas(db, u, num(f, "id"), { nama: str(f, "nama"), tutorId: num(f, "tutorId"), levelId: lv > 0 ? lv : null });
    return "Sesi diperbarui.";
  });
}

export async function buatJadwalAction(f: FormData) {
  await jalankan(keSesi(num(f, "kelasId")), ["admin"], async (u, db) => {
    await d.buatJadwal(db, u, { kelasId: num(f, "kelasId"), hari: num(f, "hari"), jamMulai: str(f, "jamMulai"), jamSelesai: str(f, "jamSelesai") });
    return "Jadwal ditambahkan.";
  });
}

export async function jadwalAction(f: FormData) {
  await jalankan(keSesi(num(f, "kelasId")), ["admin"], async (u, db) => {
    if (str(f, "aksi") === "simpan") {
      await d.ubahJadwal(db, u, num(f, "id"), { hari: num(f, "hari"), jamMulai: str(f, "jamMulai"), jamSelesai: str(f, "jamSelesai") });
      return "Jadwal disimpan.";
    }
    await d.hapusJadwal(db, u, num(f, "id"));
    return "Jadwal dihapus.";
  });
}

export async function anggotaKelasAction(f: FormData) {
  await jalankan(keSesi(num(f, "kelasId")), ["admin"], async (u, db) => {
    if (str(f, "aksi") === "keluar") {
      await d.keluarkanDariKelas(db, u, num(f, "kelasId"), num(f, "muridId"));
      return "Murid dikeluarkan dari sesi.";
    }
    const ids = f.getAll("muridId").map(Number);
    if (!ids.length) throw new d.RuleError("Centang dulu murid yang mau dimasukkan.");
    for (const id of ids) await d.masukkanKeKelas(db, u, num(f, "kelasId"), id);
    return `${ids.length} murid dimasukkan ke sesi.`;
  });
}

export async function naikLevelAction(f: FormData) {
  const kelasId = num(f, "kelasId");
  await jalankan(`/tutor/kelas/${kelasId}?buka=${num(f, "muridId")}`, ["tutor", "admin"], async (u, db) => {
    await d.naikLevel(db, u, num(f, "muridId"), num(f, "levelId"));
    return "Level murid disimpan.";
  });
}

// ---------- Admin: pengaturan ----------

const PG = "/admin/pengaturan";

export async function profilBimbelAction(f: FormData) {
  await jalankan(PG, ["admin"], async (u, db) => {
    await d.simpanProfilBimbel(db, u, {
      nama: str(f, "nama"), alamat: str(f, "alamat"), whatsapp: str(f, "whatsapp"),
      bankNama: str(f, "bankNama"), bankNorek: str(f, "bankNorek"), bankAtasNama: str(f, "bankAtasNama"),
    });
    return "Profil bimbel disimpan.";
  });
}

export async function qrisAction(f: FormData) {
  await jalankan(PG, ["admin"], async (u, db) => {
    const file = f.get("qris");
    if (!(file instanceof File) || file.size === 0) throw new d.RuleError("Pilih foto QRIS.");
    const ext = TIPE[file.type];
    if (!ext) throw new d.RuleError("QRIS harus berupa gambar JPG, PNG, atau WebP.");
    if (file.size > 5 * 1024 * 1024) throw new d.RuleError("Ukuran gambar maksimal 5 MB.");
    const kunci = `qris/cabang-${u.cabangId}-${Date.now()}.${ext}`;
    await simpanFile(kunci, Buffer.from(await file.arrayBuffer()), file.type);
    await d.simpanQris(db, u, kunci);
    return "QRIS diperbarui. Orang tua langsung melihat QRIS baru di menu Bayar SPP.";
  });
}


// ---------- Activity Time & galeri ----------

export async function buatKegiatanAction(f: FormData) {
  await jalankan("/activity", ["tutor", "admin"], async (u, db) => {
    const k = num(f, "kelasId");
    await d.buatKegiatan(db, u, {
      judul: str(f, "judul"), jenis: str(f, "jenis") === "acara" ? "acara" : "harian", tanggal: str(f, "tanggal"),
      jam: str(f, "jam") || null, deskripsi: str(f, "deskripsi") || null, kelasId: k > 0 ? k : null,
    });
    after(async () => kirimPush(db, await idOrtu(db, u.cabangId, k > 0 ? k : null), {
      judul: `${str(f, "jenis") === "acara" ? "Acara" : "Kegiatan"} baru: ${str(f, "judul")}`, isi: `Tanggal ${str(f, "tanggal")}${str(f, "jam") ? ` pukul ${str(f, "jam")}` : ""}`, url: "/activity",
    }));
    return "Kegiatan ditambahkan. Orang tua melihatnya di Activity Time.";
  });
}

export async function hapusKegiatanAction(f: FormData) {
  await jalankan("/activity", ["tutor", "admin"], async (u, db) => {
    await d.hapusKegiatan(db, u, num(f, "id"));
    return "Kegiatan dihapus.";
  });
}

export async function unggahFotoAction(f: FormData) {
  const kg = num(f, "kegiatanId");
  await jalankan(kg > 0 ? `/galeri?kegiatan=${kg}` : "/galeri", ["tutor", "admin"], async (u, db) => {
    const files = f.getAll("foto").filter((x): x is File => x instanceof File && x.size > 0);
    if (!files.length) throw new d.RuleError("Pilih minimal satu foto.");
    if (files.length > 20) throw new d.RuleError("Maksimal 20 foto sekali unggah.");
    for (const file of files) {
      const ext = TIPE[file.type];
      if (!ext) throw new d.RuleError("Foto harus JPG, PNG, atau WebP.");
      if (file.size > 8 * 1024 * 1024) throw new d.RuleError("Setiap foto maksimal 8 MB.");
    }
    for (const file of files) {
      const kunci = `galeri/cabang-${u.cabangId}/${randomUUID()}.${TIPE[file.type]}`;
      await simpanFile(kunci, Buffer.from(await file.arrayBuffer()), file.type);
      await d.simpanFoto(db, u, { fileKey: kunci, keterangan: str(f, "keterangan") || null, kegiatanId: kg > 0 ? kg : null });
    }
    return `${files.length} foto diunggah.`;
  });
}

export async function hapusFotoAction(f: FormData) {
  await jalankan("/galeri", ["tutor", "admin"], async (u, db) => {
    const key = await d.hapusFoto(db, u, num(f, "id"));
    await hapusFile(key);
    return "Foto dihapus.";
  });
}

export async function pasangKurikulumAction() {
  await jalankan(keLevel(0), ["admin"], async (u, db) => {
    const r = await d.pasangKurikulum(db, u);
    return r.nLevel ? `Kurikulum dipasang: ${r.nLevel} level, ${r.nModul} modul (Baca, Tulis, Hitung).` : "Semua level kurikulum Bimba sudah ada.";
  });
}

export async function buatSesiStandarAction(f: FormData) {
  await jalankan("/admin/kelas", ["admin"], async (u, db) => {
    const n = await d.buatSesiStandar(db, u, num(f, "tutorId"));
    return n ? `${n} sesi dibuat (Sesi 1 sampai Sesi 5). Ganti guru tiap sesi bila perlu.` : "Sesi 1 sampai Sesi 5 sudah ada.";
  });
}

export async function simpanBiodataAction(f: FormData) {
  const anak = num(f, "muridId");
  await jalankan(`/biodata?anak=${anak}`, ["ortu", "admin"], async (u, db) => {
    const ak = num(f, "anakKe");
    await d.simpanBiodata(db, u, anak, {
      namaLengkap: str(f, "namaLengkap"), tempatLahir: str(f, "tempatLahir"), tglLahir: str(f, "tglLahir"),
      jenisKelamin: str(f, "jenisKelamin"), agama: str(f, "agama"), anakKe: ak > 0 ? ak : null, noAkta: str(f, "noAkta"),
      namaAyah: str(f, "namaAyah"), namaIbu: str(f, "namaIbu"), pekerjaanAyah: str(f, "pekerjaanAyah"), pekerjaanIbu: str(f, "pekerjaanIbu"),
      hpAyah: str(f, "hpAyah"), hpIbu: str(f, "hpIbu"), alamat: str(f, "alamat"),
    });
    if (u.role === "ortu") {
      const { idAdmin } = await import("@/lib/push");
      const m = await d.getMurid(db, u, anak);
      after(async () => kirimPush(db, await idAdmin(db, u.cabangId), { judul: `Biodata ${m.nama} diisi`, isi: "Cek di menu Murid.", url: "/admin/murid" }));
    }
    return "Biodata tersimpan. Terima kasih!";
  });
}

const TIPE_VIDEO: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/3gpp": "3gp" };

/** Simpan video yang sudah diunggah langsung ke Vercel Blob (dipanggil setelah upload dari HP selesai). */
export async function simpanVideoAction(p: { pathname: string; kegiatanId: number; keterangan: string }) {
  const u = await requireUser("tutor", "admin");
  if (u.intip) return { error: "Mode cek hanya untuk melihat." };
  if (!p.pathname.startsWith(`galeri/cabang-${u.cabangId}/`)) return { error: "Lokasi berkas tidak valid." };
  const { head } = await import("@vercel/blob");
  try { await head(p.pathname); } catch { return { error: "Video tidak ditemukan di penyimpanan." }; }
  try {
    await d.simpanFoto(getDb(), u, { fileKey: p.pathname, jenis: "video", keterangan: p.keterangan || null, kegiatanId: p.kegiatanId > 0 ? p.kegiatanId : null });
  } catch (e) {
    if (e instanceof d.AccessError || e instanceof d.RuleError) return { error: e.message };
    throw e;
  }
  return { ok: true };
}

/** Unggah video kecil lewat server (dipakai bila Vercel Blob tidak aktif, mis. di komputer lokal). */
export async function unggahVideoLokalAction(f: FormData) {
  const kg = num(f, "kegiatanId");
  await jalankan(kg > 0 ? `/galeri?kegiatan=${kg}` : "/galeri", ["tutor", "admin"], async (u, db) => {
    const file = f.get("video");
    if (!(file instanceof File) || file.size === 0) throw new d.RuleError("Pilih video.");
    const ext = TIPE_VIDEO[file.type];
    if (!ext) throw new d.RuleError("Video harus MP4, MOV, atau WebM.");
    if (file.size > 3.8 * 1024 * 1024) throw new d.RuleError("Tanpa penyimpanan Blob, video maksimal 3,8 MB.");
    const kunci = `galeri/cabang-${u.cabangId}/${randomUUID()}.${ext}`;
    await simpanFile(kunci, Buffer.from(await file.arrayBuffer()), file.type);
    await d.simpanFoto(db, u, { fileKey: kunci, jenis: "video", keterangan: str(f, "keterangan") || null, kegiatanId: kg > 0 ? kg : null });
    return "Video diunggah.";
  });
}

// ---------- SPP per siswa & edit level/modul ----------

const rupiahKeAngka = (v: string) => Number(v.replace(/[^\d]/g, ""));

export async function sppMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    const v = str(f, "spp");
    const n = v ? rupiahKeAngka(v) : null;
    await d.aturSppMurid(db, u, num(f, "id"), n);
    return n ? "SPP anak disimpan." : "SPP anak kembali ke nominal umum.";
  });
}

export async function ubahTagihanAction(f: FormData) {
  await jalankan(keSpp(f), ["admin"], async (u, db) => {
    if (str(f, "aksi") === "hapus") { await d.hapusTagihan(db, u, num(f, "id")); return "Tagihan dihapus."; }
    if (str(f, "aksi") === "batal") { await d.batalLunas(db, u, num(f, "id")); return "Status lunas dibatalkan. Tagihan kembali belum bayar."; }
    await d.ubahNominalTagihan(db, u, num(f, "id"), rupiahKeAngka(str(f, "jumlah")));
    return "Nominal tagihan diubah.";
  });
}

export async function ubahLevelAction(f: FormData) {
  await jalankan(keLevel(str(f, "aksi") === "hapus" ? 0 : num(f, "id")), ["admin"], async (u, db) => {
    if (str(f, "aksi") === "hapus") { await d.hapusLevel(db, u, num(f, "id")); return "Level dihapus."; }
    await d.ubahLevel(db, u, num(f, "id"), { nama: str(f, "nama"), mapel: str(f, "mapel") });
    return "Level disimpan.";
  });
}

export async function ubahModulAction(f: FormData) {
  await jalankan(keLevel(num(f, "levelId")), ["admin"], async (u, db) => {
    const aksi = str(f, "aksi");
    if (aksi === "naik" || aksi === "turun") { await d.geserModul(db, u, num(f, "id"), aksi); return "Urutan modul diubah."; }
    await d.ubahModul(db, u, num(f, "id"), str(f, "nama"));
    return "Nama modul disimpan.";
  });
}

export async function pertemuanAction(f: FormData) {
  const kelasId = num(f, "kelasId"), muridId = num(f, "muridId");
  await jalankan(`/tutor/kelas/${kelasId}?buka=${muridId}`, ["tutor", "admin"], async (u, db) => {
    await d.catatPertemuan(db, u, { muridId, modulIds: ["baca", "tulis", "hitung"].map((k) => num(f, k)), catatan: str(f, "catatan") || null });
    return "Tersimpan. Orang tua langsung bisa melihat perkembangannya.";
  });
}

export async function fotoAnakAction(f: FormData) {
  const anak = num(f, "anak");
  await jalankan(`/beranda?anak=${anak}`, ["ortu", "admin"], async (u, db) => {
    const file = f.get("foto");
    if (!(file instanceof File) || file.size === 0) throw new d.RuleError("Pilih foto anak.");
    const ext = TIPE[file.type];
    if (!ext) throw new d.RuleError("Foto harus berupa gambar JPG, PNG, atau WebP.");
    if (file.size > 3 * 1024 * 1024) throw new d.RuleError("Ukuran foto maksimal 3 MB.");
    const kunci = `foto-anak/${anak}-${Date.now()}.${ext}`;
    await simpanFile(kunci, Buffer.from(await file.arrayBuffer()), file.type);
    const lama = await d.simpanFotoAnak(db, u, anak, kunci);
    if (lama) await hapusFile(lama).catch(() => {});
    return "Foto anak tersimpan.";
  });
}

export async function ubahNamaAkunAction(f: FormData) {
  await jalankan("/admin/akun", ["admin"], async (u, db) => {
    await d.ubahNamaAkun(db, u, num(f, "id"), str(f, "nama"), str(f, "hp"));
    return `Akun ${str(f, "nama")} disimpan.`;
  });
}

export async function hapusMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    const { nama, fotoFile } = await d.hapusMurid(db, u, num(f, "id"));
    if (fotoFile) await hapusFile(fotoFile).catch(() => {});
    return `${nama} dihapus.`;
  });
}

export async function gabungMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    const r = await d.gabungMurid(db, u, num(f, "id"), num(f, "keId"));
    if (r.fotoFile) await hapusFile(r.fotoFile).catch(() => {});
    return `${r.dari} digabung ke ${r.ke}. Absen, nilai, dan SPP-nya sekarang ada di ${r.ke}.`;
  });
}

// ---------- Koreksi data (ubah / hapus) ----------

export async function hapusKelasAction(f: FormData) {
  await jalankan(KL, ["admin"], async (u, db) => {
    const ids = f.getAll("id").map(Number);
    if (!ids.length) throw new d.RuleError("Centang dulu sesi yang mau dihapus.");
    const nama: string[] = [];
    for (const id of ids) nama.push(await d.hapusKelas(db, u, id));
    return nama.length === 1 ? `Sesi ${nama[0]} dihapus.` : `${nama.length} sesi dihapus.`;
  });
}

export async function aktifAkunAction(f: FormData) {
  await jalankan("/admin/akun", ["admin"], async (u, db) => {
    const aktif = str(f, "aksi") === "aktifkan";
    const nama = await d.aturAktifAkun(db, u, num(f, "id"), aktif);
    return aktif ? `Akun ${nama} aktif lagi.` : `Akun ${nama} dinonaktifkan dan tidak bisa masuk lagi.`;
  });
}

export async function ubahNamaMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => {
    const nama = await d.ubahNamaMurid(db, u, num(f, "id"), str(f, "nama"));
    return `Nama diganti menjadi ${nama}. Orang tua masuk dengan nama ini.`;
  });
}

export async function pulihkanMuridAction(f: FormData) {
  await jalankan("/admin/murid", ["admin"], async (u, db) => `${await d.pulihkanMurid(db, u, num(f, "id"))} aktif lagi.`);
}

export async function koreksiNilaiAction(f: FormData) {
  await jalankan(`/anak/${num(f, "muridId")}`, ["tutor", "admin"], async (u, db) => {
    if (str(f, "aksi") === "hapus") { await d.hapusNilai(db, u, num(f, "id")); return "Nilai dihapus."; }
    await d.ubahNilai(db, u, num(f, "id"), { judul: str(f, "judul"), nilai: str(f, "nilai") === "" ? NaN : num(f, "nilai") });
    return "Nilai disimpan.";
  });
}

export async function koreksiCatatanAction(f: FormData) {
  await jalankan(`/anak/${num(f, "muridId")}`, ["tutor", "admin"], async (u, db) => {
    if (str(f, "aksi") === "hapus") { await d.hapusCatatan(db, u, num(f, "id")); return "Catatan dihapus."; }
    await d.ubahCatatan(db, u, num(f, "id"), str(f, "isi"));
    return "Catatan disimpan.";
  });
}

export async function koreksiModulAction(f: FormData) {
  await jalankan(`/anak/${num(f, "muridId")}`, ["tutor", "admin"], async (u, db) => {
    if (str(f, "aksi") === "batal") { await d.batalModul(db, u, num(f, "muridId"), num(f, "modulId")); return "Tanda selesai dibatalkan."; }
    await d.tandaiModulSelesai(db, u, num(f, "muridId"), num(f, "modulId"));
    return "Modul ditandai selesai.";
  });
}

export async function koreksiPengumumanAction(f: FormData) {
  await jalankan("/pengumuman", ["tutor", "admin"], async (u, db) => {
    if (str(f, "aksi") === "hapus") { await d.hapusPengumuman(db, u, num(f, "id")); return "Pengumuman dihapus."; }
    await d.ubahPengumuman(db, u, num(f, "id"), { judul: str(f, "judul"), isi: str(f, "isi") });
    return "Pengumuman disimpan.";
  });
}

export async function ubahKegiatanAction(f: FormData) {
  await jalankan("/activity", ["tutor", "admin"], async (u, db) => {
    await d.ubahKegiatan(db, u, num(f, "id"), { judul: str(f, "judul"), tanggal: str(f, "tanggal"), jam: str(f, "jam") || null, deskripsi: str(f, "deskripsi") || null });
    return "Kegiatan disimpan.";
  });
}

export async function ubahFotoAction(f: FormData) {
  await jalankan(`/galeri?foto=${num(f, "id")}`, ["tutor", "admin"], async (u, db) => {
    await d.ubahKeteranganFoto(db, u, num(f, "id"), str(f, "keterangan"));
    return "Keterangan disimpan.";
  });
}

export async function batalIzinAction(f: FormData) {
  await jalankan(`/izin?anak=${num(f, "muridId")}`, ["ortu"], async (u, db) => {
    await d.batalIzin(db, u, num(f, "id"));
    return "Pengajuan dibatalkan.";
  });
}

// ---------- Pembukuan ----------

export async function kasAction(f: FormData) {
  const tanggal = str(f, "tanggal"), id = num(f, "id"), aksi = str(f, "aksi");
  // Kembali ke bulan catatan itu, supaya hasilnya langsung terlihat.
  const bulan = /^\d{4}-\d{2}/.test(tanggal) && aksi !== "hapus" ? tanggal.slice(0, 7) : str(f, "bulan");
  await jalankan(`/admin/pembukuan?bulan=${encodeURIComponent(bulan)}`, ["admin"], async (u, db) => {
    if (aksi === "hapus") { await d.hapusKas(db, u, id); return "Catatan dihapus."; }
    const [jenis, kategori = ""] = str(f, "kategori").split(":");
    const isi = { jenis, kategori, keterangan: str(f, "keterangan"), jumlah: rupiahKeAngka(str(f, "jumlah")), tanggal };
    if (id) { await d.ubahKas(db, u, id, isi); return "Catatan diubah."; }
    await d.catatKas(db, u, isi);
    return jenis === "masuk" ? "Pemasukan dicatat." : "Pengeluaran dicatat.";
  });
}
