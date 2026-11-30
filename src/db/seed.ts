import type { DB } from "./index";
import {
  muridLevel, absensi, cabang, jadwal, kelas, kelasMurid, kemajuanModul, levels, modul, murid, tagihan, tesNilai, users,
} from "./schema";
import { hashPin } from "@/lib/auth-core";

export const DEMO_PIN = "123456";

/** Data demo: 1 cabang, 1 admin, 3 tutor, 10 ortu, 15 murid. Semua PIN demo = 123456 (tanpa paksa ganti). */
export async function seed(db: DB) {
  const pinHash = await hashPin(DEMO_PIN);
  const [cab] = await db.insert(cabang).values({
    nama: "Bimba Rainbow Kids Griya Bekasi Permai", alamat: "Griya Bekasi Permai", whatsapp: "6281200000000",
  }).returning();
  const cabangId = cab.id;

  const [admin] = await db.insert(users).values({
    cabangId, role: "admin", nama: "Bu Sari", hp: "0811000001", pinHash, wajibGantiPin: false,
  }).returning();

  const tutors = await db.insert(users).values(
    ["Kak Dimas", "Kak Rani", "Kak Budi"].map((nama, i) => ({
      cabangId, role: "tutor" as const, nama, hp: `08120000${i + 1}0`, whatsapp: `08120000${i + 1}0`, pinHash, wajibGantiPin: false,
    })),
  ).returning();

  const ortus = await db.insert(users).values(
    Array.from({ length: 10 }, (_, i) => ({
      cabangId, role: "ortu" as const, nama: `Orang Tua ${i + 1}`, hp: `08130000${String(i + 1).padStart(2, "0")}`, pinHash, wajibGantiPin: false,
    })),
  ).returning();

  const lv = await db.insert(levels).values([
    { cabangId, mapel: "Baca", nama: "Baca Lv 1", urutan: 1 },
    { cabangId, mapel: "Baca", nama: "Baca Lv 2", urutan: 2 },
    { cabangId, mapel: "Baca", nama: "Baca Lv 3", urutan: 3, nilaiMin: 80 },
  ]).returning();

  const mods = [];
  for (const l of lv) {
    for (let i = 1; i <= 4; i++) mods.push({ cabangId, levelId: l.id, nama: `${l.nama.split(" - ")[0]} Modul ${i}`, urutan: i });
  }
  const modulRows = await db.insert(modul).values(mods).returning();

  const kls = await db.insert(kelas).values([
    { cabangId, nama: "Kelas Pelangi (Sen & Rab)", tutorId: tutors[0].id, levelId: lv[0].id },
    { cabangId, nama: "Kelas Bintang (Sel & Kam)", tutorId: tutors[1].id, levelId: lv[1].id },
    { cabangId, nama: "Kelas Matahari (Jum & Sab)", tutorId: tutors[2].id, levelId: lv[2].id },
  ]).returning();

  await db.insert(jadwal).values([
    { cabangId, kelasId: kls[0].id, hari: 1, jamMulai: "15:00", jamSelesai: "16:30" },
    { cabangId, kelasId: kls[0].id, hari: 3, jamMulai: "15:00", jamSelesai: "16:30" },
    { cabangId, kelasId: kls[1].id, hari: 2, jamMulai: "15:00", jamSelesai: "16:30" },
    { cabangId, kelasId: kls[1].id, hari: 4, jamMulai: "15:00", jamSelesai: "16:30" },
    { cabangId, kelasId: kls[2].id, hari: 5, jamMulai: "15:00", jamSelesai: "16:30" },
    { cabangId, kelasId: kls[2].id, hari: 6, jamMulai: "09:00", jamSelesai: "10:30" },
  ]);

  const namaAnak = ["Aisyah", "Budi", "Citra", "Dafa", "Eka", "Fajar", "Gita", "Hana", "Ilham", "Jihan", "Kirana", "Lutfi", "Mira", "Naufal", "Olivia"];
  const anak = await db.insert(murid).values(namaAnak.map((nama, i) => {
    const l = lv[Math.floor(i / 5)];
    return { cabangId, nama, ortuId: ortus[i % 10].id, levelId: l.id, tglLahir: `201${i % 4}-0${(i % 9) + 1}-15` };
  })).returning();

  await db.insert(kelasMurid).values(anak.map((m, i) => ({ kelasId: kls[Math.floor(i / 5)].id, muridId: m.id })));
  await db.insert(muridLevel).values(anak.map((m) => ({ muridId: m.id, mapel: "Baca", levelId: m.levelId! })));

  const tgl = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  for (const [i, m] of anak.entries()) {
    const kelasId = kls[Math.floor(i / 5)].id;
    const tutorId = tutors[Math.floor(i / 5)].id;
    const modulLevel = modulRows.filter((x) => x.levelId === m.levelId);
    const selesai = modulLevel.slice(0, i % 4);
    if (selesai.length) {
      await db.insert(kemajuanModul).values(
        selesai.map((x) => ({ cabangId, muridId: m.id, modulId: x.id, tglSelesai: tgl })),
      );
    }
    await db.insert(tesNilai).values({
      cabangId, muridId: m.id, levelId: m.levelId, judul: "Tes Bulanan", tanggal: tgl, nilai: 70 + ((i * 7) % 30), dicatatOleh: tutorId,
    });
    await db.insert(absensi).values({
      cabangId, muridId: m.id, kelasId, tanggal: tgl, status: i % 6 === 5 ? "alfa" : "hadir", dicatatOleh: tutorId,
    });
    await db.insert(tagihan).values({
      cabangId, muridId: m.id, periode: tgl.slice(0, 7), jumlah: 250_000, jatuhTempo: `${tgl.slice(0, 7)}-10`,
    });
  }
  return { cabangId, admin, tutors, ortus, kelas: kls, murid: anak, levels: lv, modul: modulRows };
}
