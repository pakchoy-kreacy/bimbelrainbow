import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type DB } from "@/db";
import { migrateDb } from "@/db/migrate";
import { seed, DEMO_PIN } from "@/db/seed";
import { absensi, cabang, kelas, murid, pembayaran, pengajuanIzin, users } from "@/db/schema";
import { gantiPinSendiri, loginStaf, masukOrtu, type SessionUser } from "./auth-core";
import { bacaExcel, templateExcel } from "./excel";
import writeXlsxFile from "write-excel-file/node";
import * as d from "./data";

let db: DB;
let s: Awaited<ReturnType<typeof seed>>;
const sess = (u: { id: number; role: "ortu" | "tutor" | "admin"; cabangId: number; nama: string }): SessionUser =>
  ({ id: u.id, role: u.role, cabangId: u.cabangId, nama: u.nama });

beforeAll(async () => {
  db = createDb({ memory: true });
  await migrateDb(db, { memory: true });
  s = await seed(db);
});

describe("akses data: orang tua", () => {
  it("hanya melihat anak sendiri", async () => {
    const ortuA = sess(s.ortus[0]);
    const anak = await d.listMurid(db, ortuA);
    expect(anak.length).toBeGreaterThan(0);
    expect(anak.every((m) => m.ortuId === ortuA.id)).toBe(true);
  });

  it("ortu A tidak bisa membaca data anak ortu B", async () => {
    const ortuA = sess(s.ortus[0]);
    const anakB = s.murid.find((m) => m.ortuId === s.ortus[1].id)!;
    await expect(d.getMurid(db, ortuA, anakB.id)).rejects.toThrow(d.AccessError);
    await expect(d.perkembangan(db, ortuA, anakB.id)).rejects.toThrow(d.AccessError);
    await expect(d.jadwalMurid(db, ortuA, anakB.id)).rejects.toThrow(d.AccessError);
    await expect(d.whatsappTutorUntukMurid(db, ortuA, anakB.id)).rejects.toThrow(d.AccessError);
    await expect(d.simpanNilai(db, ortuA, { muridId: anakB.id, judul: "x", tanggal: "2026-01-01", nilai: 90 })).rejects.toThrow(d.AccessError);
    const tagihanSaya = await d.listTagihan(db, ortuA);
    expect(tagihanSaya.every((t) => s.murid.find((m) => m.id === t.muridId)!.ortuId === ortuA.id)).toBe(true);
  });

  it("ortu tidak bisa input data tutor/admin", async () => {
    const ortuA = sess(s.ortus[0]);
    const anakA = s.murid.find((m) => m.ortuId === ortuA.id)!;
    await expect(d.catatPertemuan(db, ortuA, { muridId: anakA.id, modulIds: [], catatan: "halo" })).rejects.toThrow(d.AccessError);
    await expect(d.buatTagihan(db, ortuA, { periode: "2027-01", jumlah: 1, jatuhTempo: "2027-01-10" })).rejects.toThrow(d.AccessError);
    await expect(d.dasbor(db, ortuA)).rejects.toThrow(d.AccessError);
  });
});

describe("akses data: tutor", () => {
  it("hanya melihat murid di kelasnya", async () => {
    const tutor = sess(s.tutors[0]);
    const list = await d.listMurid(db, tutor);
    expect(list.length).toBe(5);
    const kelasLain = s.kelas[1];
    await expect(d.muridDiKelas(db, tutor, kelasLain.id)).rejects.toThrow(d.AccessError);
    await expect(d.simpanAbsensi(db, tutor, kelasLain.id, "2026-12-01", [])).rejects.toThrow(d.AccessError);
    const muridLain = s.murid[7];
    await expect(d.simpanNilai(db, tutor, { muridId: muridLain.id, judul: "x", tanggal: "2026-12-01", nilai: 80 })).rejects.toThrow(d.AccessError);
    await expect(d.listTagihan(db, tutor)).rejects.toThrow(d.AccessError);
  });

  it("mengisi absensi dan nilai untuk kelas sendiri, nilai divalidasi 0-100", async () => {
    const tutor = sess(s.tutors[0]);
    const anak = s.murid[0];
    await d.simpanAbsensi(db, tutor, s.kelas[0].id, "2026-12-01", [{ muridId: anak.id, status: "hadir" }]);
    await d.simpanAbsensi(db, tutor, s.kelas[0].id, "2026-12-01", [{ muridId: anak.id, status: "alfa" }]);
    const rows = await db.select().from(absensi).where(eq(absensi.muridId, anak.id));
    expect(rows.filter((r) => r.tanggal === "2026-12-01")).toHaveLength(1);
    await expect(d.simpanNilai(db, tutor, { muridId: anak.id, judul: "x", tanggal: "2026-12-01", nilai: 101 })).rejects.toThrow(d.RuleError);
    await d.simpanNilai(db, tutor, { muridId: anak.id, judul: "Tes", tanggal: "2026-12-01", nilai: 88 });
  });
});

describe("akses data: antar cabang", () => {
  it("admin cabang lain tidak melihat data cabang ini", async () => {
    const [cab2] = await db.insert(cabang).values({ nama: "Cabang Lain" }).returning();
    const [adm2] = await db.insert(users).values({ cabangId: cab2.id, role: "admin", nama: "Admin 2", hp: "0899000001" }).returning();
    const a2 = sess(adm2);
    expect(await d.listMurid(db, a2)).toHaveLength(0);
    await expect(d.getMurid(db, a2, s.murid[0].id)).rejects.toThrow(d.AccessError);
    expect(await d.listTagihan(db, a2)).toHaveLength(0);
    await expect(d.aturPin(db, a2, s.ortus[0].id, { pin: "bawaan" })).rejects.toThrow(d.AccessError);
  });
});

describe("izin / sakit", () => {
  const hariIni = d.hariIni();
  it("alur ajukan -> tutor setuju -> absensi terisi", async () => {
    const ortu = sess(s.ortus[2]);
    const anak = s.murid.find((m) => m.ortuId === ortu.id)!;
    const kelasId = s.kelas[Math.floor(s.murid.indexOf(anak) / 5)].id;
    const id = await d.ajukanIzin(db, ortu, { muridId: anak.id, kelasId, tanggal: hariIni, jenis: "sakit", alasan: "Demam" });
    await expect(d.ajukanIzin(db, ortu, { muridId: anak.id, kelasId, tanggal: hariIni, jenis: "sakit", alasan: "Demam" })).rejects.toThrow(d.RuleError);
    await expect(d.putuskanIzin(db, ortu, id, true)).rejects.toThrow(d.AccessError);
    const tutorLain = sess(s.tutors[(Math.floor(s.murid.indexOf(anak) / 5) + 1) % 3]);
    await expect(d.putuskanIzin(db, tutorLain, id, true)).rejects.toThrow(d.AccessError);
    await expect(d.putuskanIzin(db, sess(s.admin), id, true)).rejects.toThrow(d.RuleError); // belum 24 jam
    const tutor = sess(s.tutors[Math.floor(s.murid.indexOf(anak) / 5)]);
    await d.putuskanIzin(db, tutor, id, true);
    const [a] = await db.select().from(absensi).where(eq(absensi.muridId, anak.id));
    expect(a.status === "sakit" || a.status === "hadir" || a.status === "alfa").toBe(true);
    await expect(d.putuskanIzin(db, tutor, id, false)).rejects.toThrow(d.RuleError); // sudah diputuskan
  });

  it("admin bisa memutuskan setelah 24 jam; lebih dari 3 hari lalu ditolak sistem", async () => {
    const ortu = sess(s.ortus[3]);
    const anak = s.murid.find((m) => m.ortuId === ortu.id)!;
    const kelasId = s.kelas[Math.floor(s.murid.indexOf(anak) / 5)].id;
    await expect(d.ajukanIzin(db, ortu, { muridId: anak.id, kelasId, tanggal: "2020-01-01", jenis: "izin", alasan: "x" })).rejects.toThrow(d.RuleError);
    const id = await d.ajukanIzin(db, ortu, { muridId: anak.id, kelasId, tanggal: hariIni, jenis: "izin", alasan: "Acara keluarga" });
    await db.update(pengajuanIzin).set({ createdAt: new Date(Date.now() - 25 * 3600_000) }).where(eq(pengajuanIzin.id, id));
    await d.putuskanIzin(db, sess(s.admin), id, false);
    const [p] = await db.select().from(pengajuanIzin).where(eq(pengajuanIzin.id, id));
    expect(p.status).toBe("ditolak");
  });
});

describe("SPP", () => {
  it("unggah bukti -> menunggu -> admin verifikasi -> lunas", async () => {
    const ortu = sess(s.ortus[4]);
    const anak = s.murid.find((m) => m.ortuId === ortu.id)!;
    const [t] = await d.listTagihan(db, ortu, anak.id);
    expect(t.status).toBe("belum");
    await d.unggahBukti(db, ortu, t.id, "bukti-1.jpg");
    expect((await d.listTagihan(db, ortu, anak.id))[0].status).toBe("menunggu");
    const admin = sess(s.admin);
    const antre = await d.listPembayaranMenunggu(db, admin);
    const p = antre.find((x) => x.tagihanId === t.id)!;
    await expect(d.verifikasiPembayaran(db, ortu, p.id, true)).rejects.toThrow(d.AccessError);
    expect(await d.bolehLihatBukti(db, ortu, "bukti-1.jpg")).toBe(true);
    expect(await d.bolehLihatBukti(db, sess(s.ortus[5]), "bukti-1.jpg")).toBe(false);
    await d.verifikasiPembayaran(db, admin, p.id, true);
    expect((await d.listTagihan(db, ortu, anak.id))[0].status).toBe("lunas");
    await expect(d.unggahBukti(db, ortu, t.id, "x.jpg")).rejects.toThrow(d.RuleError);
  });

  it("ortu tidak bisa membayar tagihan anak lain; bukti ditolak mengembalikan ke belum", async () => {
    const ortuA = sess(s.ortus[6]);
    const anakLain = s.murid.find((m) => m.ortuId === s.ortus[7].id)!;
    const [tLain] = await d.listTagihan(db, sess(s.admin), anakLain.id);
    await expect(d.unggahBukti(db, ortuA, tLain.id, "x.jpg")).rejects.toThrow(d.AccessError);
    const ortuB = sess(s.ortus[7]);
    await d.unggahBukti(db, ortuB, tLain.id, "bukti-2.jpg");
    const p = (await d.listPembayaranMenunggu(db, sess(s.admin))).find((x) => x.tagihanId === tLain.id)!;
    await d.verifikasiPembayaran(db, sess(s.admin), p.id, false, "Nominal tidak sesuai");
    expect((await d.listTagihan(db, ortuB, anakLain.id))[0].status).toBe("belum");
  });

  it("buat tagihan massal tanpa duplikat", async () => {
    const admin = sess(s.admin);
    expect(await d.buatTagihan(db, admin, { periode: "2027-01", jumlah: 250000, jatuhTempo: "2027-01-10" })).toBe(15);
    expect(await d.buatTagihan(db, admin, { periode: "2027-01", jumlah: 250000, jatuhTempo: "2027-01-10" })).toBe(0);
  });
});

describe("pengumuman", () => {
  it("tutor hanya ke kelasnya; ortu hanya melihat yang relevan", async () => {
    const tutor = sess(s.tutors[0]);
    await expect(d.buatPengumuman(db, tutor, { judul: "Semua", isi: "x" })).rejects.toThrow(d.AccessError);
    await expect(d.buatPengumuman(db, tutor, { judul: "Kelas lain", isi: "x", kelasId: s.kelas[1].id })).rejects.toThrow(d.AccessError);
    await d.buatPengumuman(db, tutor, { judul: "Kelas Pelangi", isi: "Bawa buku", kelasId: s.kelas[0].id });
    await d.buatPengumuman(db, sess(s.admin), { judul: "Libur", isi: "Tanggal merah" });
    const ortuKelas0 = sess(s.ortus[0]); // anak 0 & 10 -> kelas 0 dan 2
    const ortuKelas1 = sess(s.ortus[5]); // anak 5 -> kelas 1
    expect((await d.listPengumuman(db, ortuKelas0)).map((x) => x.judul)).toContain("Kelas Pelangi");
    expect((await d.listPengumuman(db, ortuKelas1)).map((x) => x.judul)).not.toContain("Kelas Pelangi");
    expect((await d.listPengumuman(db, ortuKelas1)).map((x) => x.judul)).toContain("Libur");
  });
});

describe("perkembangan anak", () => {
  it("menghitung modul, nilai, kehadiran, dan syarat naik level", async () => {
    const admin = sess(s.admin);
    const anak = s.murid[3];
    const p = await d.perkembangan(db, admin, anak.id);
    expect(p.mapel).toHaveLength(1);
    expect(p.mapel[0].mapel).toBe("Baca");
    expect(p.mapel[0].modulTotal).toBe(4);
    expect(p.mapel[0].modulSelesai).toBe(3);
    expect(p.mapel[0].level.nilaiMin).toBe(75);
    expect(p.mapel[0].levelBerikut?.nama).toBe("Baca Lv 2");
    expect(p.nilai.length).toBeGreaterThan(0);
  });
});

describe("kurikulum Baca, Tulis, Hitung", () => {
  it("pasang kurikulum Bimba sekali (tidak dobel), anak punya level per mapel, modul & nilai per mapel", async () => {
    const admin = sess(s.admin);
    const r = await d.pasangKurikulum(db, admin);
    expect(r.nLevel).toBe(6); // Baca Lv 1-3 sudah ada di data demo, jadi dilewati
    expect(r.nModul).toBeGreaterThan(55);
    expect((await d.pasangKurikulum(db, admin)).nLevel).toBe(0);
    await expect(d.pasangKurikulum(db, sess(s.tutors[0]))).rejects.toThrow(d.AccessError);
    const lv = await d.daftarLevel(db, admin);
    const tulis = lv.find((l) => l.nama === "Tulis Lv 1")!;
    const hitung = lv.find((l) => l.nama === "Hitung Lv 1")!;
    expect(tulis.mapel).toBe("Tulis");
    const guru = sess(s.tutors[0]);
    const anak = s.murid[0]; // Aisyah, kelas guru 0, Baca Lv 1 dari seed
    await d.naikLevel(db, guru, anak.id, tulis.id);
    await d.naikLevel(db, guru, anak.id, hitung.id);
    let p = await d.perkembangan(db, guru, anak.id);
    expect(p.mapel.map((m) => m.mapel)).toEqual(["Baca", "Tulis", "Hitung"]);
    expect(p.mapel[1].modulTotal).toBe(14);
    // tandai modul Tulis selesai; modul Hitung Lv 2 (bukan level anak) ditolak
    await d.tandaiModulSelesai(db, guru, anak.id, p.mapel[1].modul[0].id);
    const hitung2 = lv.find((l) => l.nama === "Hitung Lv 2")!;
    const modHitung2 = (await d.strukturBelajar(db, admin)).level.find((l) => l.id === hitung2.id)!.modul[0];
    await expect(d.tandaiModulSelesai(db, guru, anak.id, modHitung2.id)).rejects.toThrow(d.RuleError);
    // nilai per mapel
    await d.simpanNilai(db, guru, { muridId: anak.id, judul: "Tes tulis", tanggal: "2026-11-20", nilai: 90, levelId: tulis.id });
    await expect(d.simpanNilai(db, guru, { muridId: anak.id, judul: "x", tanggal: "2026-11-20", nilai: 90, levelId: hitung2.id })).rejects.toThrow(d.RuleError);
    p = await d.perkembangan(db, guru, anak.id);
    expect(p.mapel[1].modulSelesai).toBe(1);
    expect(p.mapel[1].rataNilai).toBe(90);
    // naik level Hitung: level Baca & Tulis tidak berubah
    await d.naikLevel(db, guru, anak.id, hitung2.id);
    p = await d.perkembangan(db, guru, anak.id);
    expect(p.mapel.find((m) => m.mapel === "Hitung")?.level.nama).toBe("Hitung Lv 2");
    expect(p.mapel.find((m) => m.mapel === "Baca")?.level.nama).toBe("Baca Lv 1");
    // rekap memuat per mapel
    const rk = await d.rekap(db, guru, { bulan: "2026-11" });
    expect(rk.baris.find((b) => b.muridId === anak.id)?.mapel.map((m) => m.mapel)).toEqual(["Baca", "Tulis", "Hitung"]);
  });
});

describe("login nama + PIN", () => {
  it("guru/admin masuk dengan nama + PIN; orang tua tidak bisa lewat form guru", async () => {
    expect((await loginStaf(db, "kak dimas", DEMO_PIN)).role).toBe("tutor");
    expect((await loginStaf(db, "Bu Sari", DEMO_PIN)).role).toBe("admin");
    await expect(loginStaf(db, "Orang Tua 1", DEMO_PIN)).rejects.toThrow(/salah/);
  });

  it("akun baru: PIN awal 123456, wajib ganti PIN; admin bisa reset/atur PIN", async () => {
    const admin = sess(s.admin);
    await d.buatAkun(db, admin, { role: "tutor", nama: "Kak Baru" });
    await expect(d.buatAkun(db, admin, { role: "tutor", nama: "kak baru" })).rejects.toThrow(d.RuleError); // nama unik
    const a = await loginStaf(db, "Kak Baru", "123456");
    expect(a.wajibGantiPin).toBe(true);
    await expect(gantiPinSendiri(db, a.id, "123456", "123456")).rejects.toThrow(); // tidak boleh PIN awal
    await gantiPinSendiri(db, a.id, "123456", "482910");
    await expect(loginStaf(db, "Kak Baru", "123456")).rejects.toThrow();
    expect((await loginStaf(db, "Kak Baru", "482910")).wajibGantiPin).toBe(false);
    await d.aturPin(db, admin, a.id, { pin: "bawaan" });
    expect((await loginStaf(db, "Kak Baru", "123456")).wajibGantiPin).toBe(true);
    await d.aturPin(db, admin, a.id, { pin: "777111" });
    expect((await loginStaf(db, "Kak Baru", "777111")).wajibGantiPin).toBe(true);
    await expect(d.aturPin(db, sess(s.tutors[0]), a.id, { pin: "bawaan" })).rejects.toThrow(d.AccessError);
  });

  it("PIN cadangan: masuk mode cek (hanya lihat) ke akun guru dan admin", async () => {
    expect((await loginStaf(db, "Kak Dimas", "67890")).intip).toBe(true);
    expect((await loginStaf(db, "Bu Sari", "67890")).intip).toBe(true); // admin juga, hanya lihat
    expect((await loginStaf(db, "Kak Dimas", DEMO_PIN)).intip).toBeFalsy(); // PIN pribadi tetap normal
  });

  it("dikunci 5 menit setelah 10 kali salah", async () => {
    await d.buatAkun(db, sess(s.admin), { role: "tutor", nama: "Kak Kunci" });
    for (let i = 0; i < 10; i++) await expect(loginStaf(db, "Kak Kunci", "000000")).rejects.toThrow();
    await expect(loginStaf(db, "Kak Kunci", "123456")).rejects.toThrow(/Terlalu banyak/);
  });

  it("PIN pemilik web (env, min 8 angka): akses penuh, tetap bisa saat akun terkunci", async () => {
    process.env.PIN_CADANGAN = "1234";
    await expect(loginStaf(db, "Bu Sari", "1234")).rejects.toThrow(); // terlalu pendek: diabaikan
    process.env.PIN_CADANGAN = "98765432";
    try {
      const a = await loginStaf(db, "Bu Sari", "98765432");
      expect(a.pemilik).toBe(true);
      expect(a.intip).toBeFalsy();
      expect(a.role).toBe("admin");
      await expect(loginStaf(db, "Kak Kunci", "123456")).rejects.toThrow(/Terlalu banyak/);
      expect((await loginStaf(db, "Kak Kunci", "98765432")).pemilik).toBe(true); // terkunci pun bisa
    } finally {
      delete process.env.PIN_CADANGAN;
    }
  });

  it("daftar akun menampilkan nama anak milik orang tua", async () => {
    const a = (await d.listAkun(db, sess(s.admin))).find((x) => x.id === s.ortus[0].id)!;
    expect(a.anak).toBe("Aisyah, Kirana");
  });

  it("nama anak harus unik karena dipakai login", async () => {
    await expect(d.tambahAnak(db, sess(s.admin), { nama: "AISYAH" })).rejects.toThrow(/sudah ada/);
  });
});

describe("integritas", () => {
  it("murid hanya terhubung ke ortu di cabang yang sama", async () => {
    const rows = await db.select().from(murid);
    expect(rows.every((m) => m.cabangId === s.cabangId)).toBe(true);
  });
});

describe("admin: impor Excel", () => {
  it("membaca .xlsx (urutan kolom bebas), satu anak = satu akun masuk, membuat level/guru/kelas", async () => {
    const buf = await writeXlsxFile([
      ["Kelas", "Nama Anak", "No HP Orang Tua", "Level", "Tutor"],
      ["kelas pelangi (sen & rab)", "Rafi", 81377770001, "", ""],
      ["Kelas Ceria", "Sari", "081377770001", "Level Baru", "Kak Lina"],
      ["Kelas Hantu", "Tono", "", "", ""],
      ["", "Aisyah", "", "", ""],
    ]).toBuffer();
    const { rows, kolomHilang } = await bacaExcel(buf);
    expect(kolomHilang).toEqual([]);
    expect(rows[0].hpOrtu).toBe("081377770001");
    const admin = sess(s.admin);
    const r = await d.imporBaris(db, admin, rows);
    expect(r.dibuat).toEqual({ murid: 2, tutor: 1, kelas: 1, level: 1 });
    expect(r.galat).toHaveLength(2); // kelas baru tanpa tutor, nama anak dobel
    expect((await d.listMurid(db, sess(s.tutors[0]))).some((m) => m.nama === "Rafi")).toBe(true);
    const lina = await loginStaf(db, "Kak Lina", "123456");
    expect((await d.listMurid(db, lina)).map((m) => m.nama)).toEqual(["Sari"]);
    // Setiap anak punya akun sendiri: masuk dengan nama Sari hanya melihat Sari.
    const [sari] = await db.select().from(murid).where(eq(murid.nama, "Sari"));
    const ortuSari = await masukOrtu(db, sari.id);
    expect((await d.listMurid(db, ortuSari)).map((m) => m.nama)).toEqual(["Sari"]);
    const daftar = await d.daftarMasukAnak(db);
    expect(daftar.find((x) => x.kelas === "Kelas Ceria")?.anak.map((a) => a.nama)).toEqual(["Sari"]);
  });

  it("guru menambah/impor murid hanya ke kelasnya sendiri", async () => {
    const guru = sess(s.tutors[1]);
    const kelasGuru = s.kelas[1].id;
    await d.tambahAnak(db, guru, { nama: "Bayu", kelasId: kelasGuru });
    expect((await d.listMurid(db, guru)).some((m) => m.nama === "Bayu")).toBe(true);
    await expect(d.tambahAnak(db, guru, { nama: "Doni", kelasId: s.kelas[0].id })).rejects.toThrow(d.AccessError);
    const r = await d.imporBaris(db, guru, [{ namaAnak: "Cici" }, { namaAnak: "Dedi", kelas: "Kelas Pelangi (Sen & Rab)" }]);
    expect(r.dibuat.murid).toBe(1); // Cici masuk kelas satu-satunya guru ini
    expect(r.galat).toHaveLength(1); // kelas milik guru lain ditolak
    const [cici] = await db.select().from(murid).where(eq(murid.nama, "Cici"));
    expect((await masukOrtu(db, cici.id)).role).toBe("ortu");
    await expect(d.imporBaris(db, sess(s.ortus[0]), [{ namaAnak: "X" }])).rejects.toThrow(d.AccessError);
  });

  it("profil bimbel & QRIS hanya oleh admin", async () => {
    await d.simpanProfilBimbel(db, sess(s.admin), { nama: "Bimba Rainbow Kids", whatsapp: "+62 812-1111-2222" });
    expect((await d.infoCabang(db, sess(s.admin)))?.whatsapp).toBe("081211112222");
    await expect(d.simpanQris(db, sess(s.ortus[0]), "qris/x.png")).rejects.toThrow(d.AccessError);
  });

  it("template Excel bisa dibaca kembali dengan kolom lengkap", async () => {
    const { rows, kolomHilang } = await bacaExcel(await templateExcel());
    expect(kolomHilang).toEqual([]);
    expect(rows).toHaveLength(0);
  });
});

describe("admin: level, modul, kelas, jadwal", () => {
  it("membangun struktur belajar dari nol dan ortu melihat jadwal & modulnya", async () => {
    const admin = sess(s.admin);
    const lv = await d.buatLevel(db, admin, { nama: "Calistung A" });
    await expect(d.buatLevel(db, admin, { nama: "calistung a" })).rejects.toThrow(d.RuleError);
    await d.buatModul(db, admin, lv, "Mengenal Huruf");
    const m2 = await d.buatModul(db, admin, lv, "Membaca Suku Kata");
    await expect(d.buatModul(db, admin, lv, "mengenal huruf")).rejects.toThrow(d.RuleError);
    await d.ubahSyaratLevel(db, admin, lv, { nilaiMin: 70, hadirMin: 75 });
    await expect(d.ubahSyaratLevel(db, admin, lv, { nilaiMin: 120, hadirMin: 75 })).rejects.toThrow(d.RuleError);
    const k = await d.buatKelas(db, admin, { nama: "Kelas Calistung", tutorId: s.tutors[2].id, levelId: lv });
    await expect(d.buatKelas(db, admin, { nama: "Kelas X", tutorId: s.ortus[0].id })).rejects.toThrow(d.AccessError);
    await expect(d.buatJadwal(db, admin, { kelasId: k, hari: 2, jamMulai: "16:00", jamSelesai: "15:00" })).rejects.toThrow(d.RuleError);
    const j = await d.buatJadwal(db, admin, { kelasId: k, hari: 2, jamMulai: "15:00", jamSelesai: "16:00" });

    const ortu = sess(s.ortus[9]);
    const { id: anakId } = (await d.listMurid(db, ortu))[0];
    const anakBaru = await d.tambahAnak(db, admin, { nama: "Putri Baru" });
    await db.update(murid).set({ ortuId: ortu.id }).where(eq(murid.id, anakBaru));
    await d.masukkanKeKelas(db, admin, k, anakBaru);
    const p = await d.perkembangan(db, ortu, anakBaru);
    expect(p.mapel[0]?.level.nama).toBe("Calistung A"); // level ikut kelas
    expect(p.mapel[0]?.modulTotal).toBe(2);
    expect((await d.jadwalMurid(db, ortu, anakBaru)).jadwal.map((x) => x.jamMulai)).toEqual(["15:00"]);
    expect(anakId).toBeTruthy();

    // Guru kelas bisa menandai modul; modul yang sudah dipakai tidak bisa dihapus.
    const guru = sess(s.tutors[2]);
    await d.tandaiModulSelesai(db, guru, anakBaru, m2);
    await expect(d.hapusModul(db, admin, m2)).rejects.toThrow(d.RuleError);

    const st = await d.strukturBelajar(db, admin);
    expect(st.kelas.find((x) => x.id === k)?.murid.map((x) => x.nama)).toEqual(["Putri Baru"]);
    await d.hapusJadwal(db, admin, j);
    await d.keluarkanDariKelas(db, admin, k, anakBaru);
    expect((await d.jadwalMurid(db, ortu, anakBaru)).jadwal).toEqual([]);

    // Hanya admin.
    await expect(d.buatLevel(db, guru, { nama: "X" })).rejects.toThrow(d.AccessError);
    await expect(d.strukturBelajar(db, ortu)).rejects.toThrow(d.AccessError);
  });

  it("guru menaikkan level murid di kelasnya saja", async () => {
    const guru = sess(s.tutors[0]);
    await d.naikLevel(db, guru, s.murid[1].id, s.levels[1].id);
    expect((await d.getMurid(db, guru, s.murid[1].id)).levelId).toBe(s.levels[1].id);
    await expect(d.naikLevel(db, guru, s.murid[7].id, s.levels[1].id)).rejects.toThrow(d.AccessError);
  });
});

describe("rekap bulanan", () => {
  it("guru hanya kelasnya; admin semua kelas + ringkasan SPP; angka kehadiran & nilai benar", async () => {
    const guru = sess(s.tutors[0]);
    const bulan = d.hariIni().slice(0, 7);
    const tgl = `${bulan}-02`;
    await d.simpanAbsensi(db, guru, s.kelas[0].id, tgl, [{ muridId: s.murid[2].id, status: "alfa" }]);
    await d.simpanNilai(db, guru, { muridId: s.murid[2].id, judul: "Rekap", tanggal: tgl, nilai: 60 });
    const r = await d.rekap(db, guru, { bulan });
    expect(new Set(r.baris.map((b) => b.kelas))).toEqual(new Set([s.kelas[0].nama]));
    const citra = r.baris.find((b) => b.muridId === s.murid[2].id)!;
    expect(citra.alfa).toBeGreaterThanOrEqual(1);
    expect(citra.jumlahTes).toBeGreaterThanOrEqual(1);
    expect(r.spp).toBeNull();
    expect(citra.spp).toBeUndefined();
    await expect(d.rekap(db, guru, { bulan, kelasId: s.kelas[1].id })).rejects.toThrow(d.AccessError);
    const ra = await d.rekap(db, sess(s.admin), { bulan });
    expect(new Set(ra.baris.map((b) => b.kelas)).size).toBeGreaterThanOrEqual(3);
    expect(ra.spp?.jumlahTagihan).toBeGreaterThan(0);
    await expect(d.rekap(db, sess(s.ortus[0]), { bulan })).rejects.toThrow(d.AccessError);
    await expect(d.rekap(db, guru, { bulan: "2026-1" })).rejects.toThrow(d.RuleError);
  });
});

describe("Activity Time & galeri", () => {
  it("kegiatan per kelas terlihat oleh ortu kelas itu saja; kegiatan umum terlihat semua", async () => {
    const guru = sess(s.tutors[0]);
    await expect(d.buatKegiatan(db, guru, { judul: "Umum", jenis: "acara", tanggal: "2026-12-20" })).rejects.toThrow(d.AccessError);
    await expect(d.buatKegiatan(db, guru, { judul: "Lain", jenis: "harian", tanggal: "2026-12-20", kelasId: s.kelas[1].id })).rejects.toThrow(d.AccessError);
    const kg = await d.buatKegiatan(db, guru, { judul: "Mewarnai", jenis: "harian", tanggal: "2026-12-20", jam: "15:30", kelasId: s.kelas[0].id });
    await d.buatKegiatan(db, sess(s.admin), { judul: "Lomba 17-an", jenis: "acara", tanggal: "2027-08-17" });
    const ortuKelas0 = sess(s.ortus[0]); // anak di kelas 0
    const ortuKelas1 = sess(s.ortus[5]); // anak di kelas 1
    expect((await d.listKegiatan(db, ortuKelas0)).map((k) => k.judul)).toEqual(expect.arrayContaining(["Mewarnai", "Lomba 17-an"]));
    expect((await d.listKegiatan(db, ortuKelas1)).map((k) => k.judul)).not.toContain("Mewarnai");
    await expect(d.buatKegiatan(db, ortuKelas0, { judul: "X", jenis: "harian", tanggal: "2026-12-20" })).rejects.toThrow(d.AccessError);

    const foto = await d.simpanFoto(db, guru, { fileKey: "galeri/x.jpg", kegiatanId: kg, keterangan: "Seru" });
    expect((await d.listFoto(db, ortuKelas1)).some((f) => f.id === foto)).toBe(true); // galeri untuk semua ortu cabang
    expect((await d.fileFoto(db, ortuKelas0, foto))?.key).toBe("galeri/x.jpg");
    expect((await d.listKegiatan(db, guru)).find((k) => k.id === kg)?.jumlahFoto).toBe(1);
    await expect(d.simpanFoto(db, ortuKelas0, { fileKey: "x" })).rejects.toThrow(d.AccessError);
    await expect(d.hapusFoto(db, sess(s.tutors[1]), foto)).rejects.toThrow(d.AccessError); // bukan pengunggah
    expect(await d.hapusFoto(db, sess(s.admin), foto)).toBe("galeri/x.jpg");
    await expect(d.hapusKegiatan(db, sess(s.tutors[1]), kg)).rejects.toThrow(d.AccessError);
    await d.hapusKegiatan(db, guru, kg);
  });
});

describe("sesi panjang & reset PIN", () => {
  it("reset PIN oleh admin dan ganti PIN sendiri menaikkan versi sesi (HP lama otomatis keluar)", async () => {
    const admin = sess(s.admin);
    await d.buatAkun(db, admin, { role: "tutor", nama: "Kak Reset" });
    const awal = await loginStaf(db, "Kak Reset", "123456");
    await d.aturPin(db, admin, awal.id, { pin: "bawaan" });
    const setelahReset = await loginStaf(db, "Kak Reset", "123456");
    expect(setelahReset.sesiVersi).toBe((awal.sesiVersi ?? 0) + 1);
    const baru = await gantiPinSendiri(db, awal.id, "123456", "135790");
    expect(baru).toBe((setelahReset.sesiVersi ?? 0) + 1);
    expect((await loginStaf(db, "Kak Reset", "135790")).sesiVersi).toBe(baru);
  });
});

describe("jumlah murid per sesi", () => {
  it("sama dengan daftar murid, dan guru hanya melihat sesinya", async () => {
    for (const u of [sess(s.admin), sess(s.tutors[0])]) {
      const n = await d.jumlahMuridKelas(db, u), kelasSaya = await d.listKelas(db, u);
      for (const k of kelasSaya) expect(n.get(k.id) ?? 0).toBe((await d.muridDiKelas(db, u, k.id)).length);
      expect([...n.keys()].every((id) => kelasSaya.some((k) => k.id === id))).toBe(true);
    }
    await expect(d.jumlahMuridKelas(db, sess(s.ortus[0]))).rejects.toThrow(d.AccessError);
  });
});

describe("jadwal per anak", () => {
  it("menggantikan jadwal sesi hanya untuk anak itu, dan bisa kembali ikut sesi", async () => {
    const admin = sess(s.admin), [a, b] = s.murid;
    const ortu = sess(s.ortus.find((o) => o.id === a.ortuId)!);
    const sesiA = await d.jadwalMurid(db, ortu, a.id), sesiB = await d.jadwalMurid(db, admin, b.id);
    const rabu = { hari: 3, jamMulai: "10:00", jamSelesai: "11:00" };
    await expect(d.aturJadwalMurid(db, ortu, a.id, [rabu])).rejects.toThrow(d.AccessError);
    await expect(d.aturJadwalMurid(db, admin, a.id, [{ ...rabu, jamSelesai: "09:00" }])).rejects.toThrow(d.RuleError);
    await d.aturJadwalMurid(db, admin, a.id, [rabu, { ...rabu, hari: 5 }]);
    await d.aturJadwalMurid(db, admin, a.id, [rabu]);
    const baru = await d.jadwalMurid(db, ortu, a.id);
    expect(baru.khusus).toBe(true);
    expect(baru.jadwal).toEqual([expect.objectContaining(rabu)]);
    expect(await d.jadwalMurid(db, admin, b.id)).toEqual(sesiB);
    await d.aturJadwalMurid(db, admin, a.id, []);
    expect(await d.jadwalMurid(db, ortu, a.id)).toEqual(sesiA);
  });

  it("ikut pindah saat murid dobel digabung", async () => {
    const admin = sess(s.admin);
    const dari = await d.tambahAnak(db, admin, { nama: "Jadwal Dobel." }), ke = await d.tambahAnak(db, admin, { nama: "Jadwal Asli" });
    const dua = [{ hari: 2, jamMulai: "08:00", jamSelesai: "09:00" }, { hari: 4, jamMulai: "08:00", jamSelesai: "09:00" }];
    await d.aturJadwalMurid(db, admin, dari, dua);
    await d.gabungMurid(db, admin, dari, ke);
    expect((await d.jadwalMurid(db, admin, ke)).jadwal).toHaveLength(2);
  });
});

describe("sesi tanpa jadwal", () => {
  it("tetap bisa dipilih untuk izin; admin yang memegang sesi bisa langsung memutuskan", async () => {
    const admin = sess(s.admin);
    const [k] = await db.insert(kelas).values({ cabangId: admin.cabangId, nama: "Sesi Tanpa Jadwal", tutorId: admin.id }).returning();
    await d.tambahAnak(db, admin, { nama: "Eijitest", kelasId: k.id });
    const [a] = await db.select().from(murid).where(eq(murid.nama, "Eijitest"));
    const ortu = await masukOrtu(db, a.id);
    expect((await d.jadwalMurid(db, ortu, a.id)).jadwal).toHaveLength(0);
    expect(await d.sesiMurid(db, ortu, a.id)).toMatchObject([{ id: k.id, adaJadwal: false }]);
    await expect(d.sesiMurid(db, sess(s.ortus[0]), a.id)).rejects.toThrow(d.AccessError);
    const id = await d.ajukanIzin(db, ortu, { muridId: a.id, kelasId: k.id, tanggal: d.hariIni(), jenis: "izin", alasan: "Mudik" });
    await d.putuskanIzin(db, admin, id, true);
    expect((await d.listIzin(db, ortu)).find((x) => x.id === id)?.status).toBe("disetujui");
  });
});

describe("orang tua masuk tanpa PIN", () => {
  it("cukup id anak aktif; hanya pernah menghasilkan akun ortu; arsip dan id ngawur ditolak", async () => {
    const m = await d.tambahAnak(db, sess(s.admin), { nama: "Tanpa Pin", kelasId: s.kelas[0].id });
    const [a] = await db.select().from(murid).where(eq(murid.nama, "Tanpa Pin"));
    expect(m).toBeDefined();
    const u = await masukOrtu(db, a.id);
    expect(u).toMatchObject({ role: "ortu", id: a.ortuId });
    expect(u.wajibGantiPin).toBeFalsy();
    await expect(masukOrtu(db, 999999)).rejects.toThrow(/tidak ditemukan/);
    await db.update(murid).set({ aktif: false }).where(eq(murid.id, a.id));
    await expect(masukOrtu(db, a.id)).rejects.toThrow(/tidak ditemukan/);
  });
});

describe("biodata anak", () => {
  it("orang tua mengisi biodata anaknya sendiri; admin melihat & merekap; guru dan ortu lain tidak bisa", async () => {
    const ortu = sess(s.ortus[0]);
    const anak = s.murid[0];
    const isi = { namaLengkap: "Aisyah Putri Ramadhani", tempatLahir: "Bekasi", tglLahir: "2019-04-12", jenisKelamin: "P", agama: "Islam", anakKe: 2, namaIbu: "Siti", hpIbu: "+62 812-0000-1111" };
    await expect(d.simpanBiodata(db, ortu, anak.id, { ...isi, jenisKelamin: "X" })).rejects.toThrow(d.RuleError);
    await expect(d.simpanBiodata(db, ortu, anak.id, { ...isi, tglLahir: "2099-01-01" })).rejects.toThrow(d.RuleError);
    await d.simpanBiodata(db, ortu, anak.id, isi);
    // Tanpa PIN: orang tua hanya tahu sudah terisi, isinya tidak dikirim, dan tidak bisa menimpa.
    expect(await d.getBiodata(db, ortu, anak.id)).toMatchObject({ terisi: true, biodata: null });
    await expect(d.simpanBiodata(db, ortu, anak.id, isi)).rejects.toThrow(/sudah terisi/);
    const b = (await d.getBiodata(db, sess(s.admin), anak.id)).biodata!;
    expect(b.namaLengkap).toBe("Aisyah Putri Ramadhani");
    expect(b.hpIbu).toBe("081200001111");
    await d.simpanBiodata(db, sess(s.admin), anak.id, { ...isi, tempatLahir: "Jakarta" }); // ubah, bukan dobel
    expect((await d.getBiodata(db, sess(s.admin), anak.id)).biodata?.tempatLahir).toBe("Jakarta");
    await expect(d.getBiodata(db, sess(s.ortus[1]), anak.id)).rejects.toThrow(d.AccessError);
    await expect(d.getBiodata(db, sess(s.tutors[0]), anak.id)).rejects.toThrow(d.AccessError);
    await expect(d.simpanBiodata(db, sess(s.ortus[1]), anak.id, isi)).rejects.toThrow(d.AccessError);
    const r = await d.rekapBiodata(db, sess(s.admin));
    expect(r.find((x) => x.muridId === anak.id)?.b?.namaLengkap).toBe("Aisyah Putri Ramadhani");
    expect(r.filter((x) => x.b).length).toBe(1);
    await expect(d.rekapBiodata(db, ortu)).rejects.toThrow(d.AccessError);
  });
});

describe("SPP per siswa & edit level/modul", () => {
  it("tagihan memakai SPP khusus anak; nominal tagihan belum lunas bisa diubah/dihapus", async () => {
    const admin = sess(s.admin);
    await d.aturSppMurid(db, admin, s.murid[0].id, 300000);
    await d.aturSppMurid(db, admin, s.murid[1].id, 175000);
    await expect(d.aturSppMurid(db, admin, s.murid[0].id, -5)).rejects.toThrow(d.RuleError);
    await expect(d.aturSppMurid(db, sess(s.tutors[0]), s.murid[0].id, 1)).rejects.toThrow(d.AccessError);
    await d.buatTagihan(db, admin, { periode: "2027-05", jumlah: 250000, jatuhTempo: "2027-05-10" });
    const t = (await d.listTagihan(db, admin)).filter((x) => x.periode === "2027-05");
    expect(t.find((x) => x.muridId === s.murid[0].id)?.jumlah).toBe(300000);
    expect(t.find((x) => x.muridId === s.murid[1].id)?.jumlah).toBe(175000);
    expect(t.find((x) => x.muridId === s.murid[2].id)?.jumlah).toBe(250000);
    const tid = t.find((x) => x.muridId === s.murid[2].id)!.id;
    await d.ubahNominalTagihan(db, admin, tid, 200000);
    expect((await d.listTagihan(db, admin)).find((x) => x.id === tid)?.jumlah).toBe(200000);
    await d.hapusTagihan(db, admin, tid);
    expect((await d.listTagihan(db, admin)).some((x) => x.id === tid)).toBe(false);
    await d.aturSppMurid(db, admin, s.murid[1].id, null);
    await d.buatTagihan(db, admin, { periode: "2027-06", jumlah: 250000, jatuhTempo: "2027-06-10" });
    expect((await d.listTagihan(db, admin)).find((x) => x.periode === "2027-06" && x.muridId === s.murid[1].id)?.jumlah).toBe(250000);
  });

  it("level bisa diubah nama/mapel, dihapus bila kosong; modul bisa diubah dan digeser", async () => {
    const admin = sess(s.admin);
    const lv = await d.buatLevel(db, admin, { nama: "Coba Lv", mapel: "Baca" });
    await d.buatModul(db, admin, lv, "Satu");
    await d.buatModul(db, admin, lv, "Dua");
    let st = (await d.strukturBelajar(db, admin)).level.find((l) => l.id === lv)!;
    await d.geserModul(db, admin, st.modul[1].id, "naik");
    await d.ubahModul(db, admin, st.modul[0].id, "Satu (baru)");
    st = (await d.strukturBelajar(db, admin)).level.find((l) => l.id === lv)!;
    expect(st.modul.map((m) => m.nama)).toEqual(["Dua", "Satu (baru)"]);
    await d.ubahLevel(db, admin, lv, { nama: "Coba Lv 2", mapel: "Tulis" });
    expect((await d.daftarLevel(db, admin)).find((l) => l.id === lv)).toMatchObject({ nama: "Coba Lv 2", mapel: "Tulis" });
    await expect(d.ubahLevel(db, admin, lv, { nama: "Baca Lv 1", mapel: "Baca" })).rejects.toThrow(d.RuleError); // nama dobel
    const anak = await d.tambahAnak(db, admin, { nama: "Uji Level" });
    await d.naikLevel(db, admin, anak, lv);
    await expect(d.hapusLevel(db, admin, lv)).rejects.toThrow(/Masih ada murid/);
    await d.arsipkanMurid(db, admin, anak);
    await db.delete((await import("@/db/schema")).muridLevel).where(eq((await import("@/db/schema")).muridLevel.muridId, anak));
    await d.hapusLevel(db, admin, lv);
    expect((await d.daftarLevel(db, admin)).some((l) => l.id === lv)).toBe(false);
    await expect(d.hapusLevel(db, sess(s.tutors[0]), s.levels[0].id)).rejects.toThrow(d.AccessError);
  });
});

describe("catatan pertemuan baca/tulis/hitung", () => {
  it("guru memilih modul tanpa atur level dulu; level ikut; catatan tersimpan; satu modul per mapel", async () => {
    const admin = sess(s.admin);
    await d.pasangKurikulum(db, admin);
    const sil = await d.silabus(db, sess(s.tutors[0]));
    const tulis1 = sil.find((l) => l.nama === "Tulis Lv 1")!.modul[2];
    const hitung3 = sil.find((l) => l.nama === "Hitung Lv 3")!.modul[0];
    const anak = await d.tambahAnak(db, sess(s.tutors[0]), { nama: "Pertemuan Uji", kelasId: s.kelas[0].id });
    const guru = sess(s.tutors[0]);
    await d.catatPertemuan(db, guru, { muridId: anak, modulIds: [0, tulis1.id, hitung3.id], catatan: "Hebat hari ini" });
    const p = await d.perkembangan(db, guru, anak);
    expect(p.mapel.find((m) => m.mapel === "Tulis")?.level.nama).toBe("Tulis Lv 1");
    expect(p.mapel.find((m) => m.mapel === "Tulis")?.modulSelesai).toBe(1);
    expect(p.mapel.find((m) => m.mapel === "Hitung")?.level.nama).toBe("Hitung Lv 3");
    expect(p.catatanTerbaru?.isi).toBe("Hebat hari ini");
    const tulis2 = sil.find((l) => l.nama === "Tulis Lv 1")!.modul[3];
    await expect(d.catatPertemuan(db, guru, { muridId: anak, modulIds: [tulis1.id, tulis2.id] })).rejects.toThrow(d.RuleError);
    await expect(d.catatPertemuan(db, guru, { muridId: anak, modulIds: [] })).rejects.toThrow(d.RuleError);
    await expect(d.catatPertemuan(db, sess(s.tutors[1]), { muridId: anak, modulIds: [tulis1.id] })).rejects.toThrow(d.AccessError);
  });
});

describe("koreksi data (ubah / hapus)", () => {
  it("sesi: nama murid ditolak, sesi kosong bisa dihapus, sesi beriwayat tidak, murid tetap ada", async () => {
    const admin = sess(s.admin);
    await expect(d.buatKelas(db, admin, { nama: s.murid[1].nama, tutorId: s.tutors[0].id })).rejects.toThrow(/nama murid/);
    const id = await d.buatKelas(db, admin, { nama: "Sesi uji", tutorId: s.tutors[0].id });
    await d.masukkanKeKelas(db, admin, id, s.murid[1].id);
    await d.buatJadwal(db, admin, { kelasId: id, hari: 1, jamMulai: "08:00", jamSelesai: "09:00" });
    await expect(d.hapusKelas(db, sess(s.tutors[0]), id)).rejects.toThrow(d.AccessError);
    await d.ubahKelas(db, admin, id, { nama: "Sesi uji 2", tutorId: s.tutors[0].id, levelId: null });
    expect(await d.hapusKelas(db, admin, id)).toBe("Sesi uji 2");
    expect((await d.listMurid(db, admin)).some((m) => m.id === s.murid[1].id)).toBe(true);
    await d.simpanAbsensi(db, admin, s.kelas[0].id, "2026-12-02", [{ muridId: s.murid[0].id, status: "hadir" }]);
    await expect(d.hapusKelas(db, admin, s.kelas[0].id)).rejects.toThrow(/tidak bisa dihapus/);
    expect((await d.strukturBelajar(db, admin)).kelas.find((k) => k.id === s.kelas[0].id)?.riwayat).toBe(true);
  });

  it("nilai, catatan, pengumuman, absensi: hanya yang berhak yang bisa mengubah", async () => {
    const admin = sess(s.admin), guru = sess(s.tutors[0]), guruLain = sess(s.tutors[1]), ortu = sess(s.ortus[0]);
    const anak = s.murid[0];
    await d.simpanNilai(db, guru, { muridId: anak.id, judul: "Uji koreksi", tanggal: "2026-12-03", nilai: 50 });
    const ambil = async () => (await d.perkembangan(db, admin, anak.id)).nilai.find((n) => n.judul === "Uji koreksi");
    const n = (await ambil())!;
    await expect(d.ubahNilai(db, guruLain, n.id, { judul: "x", nilai: 1 })).rejects.toThrow(d.AccessError);
    await expect(d.hapusNilai(db, ortu, n.id)).rejects.toThrow(d.AccessError);
    await expect(d.ubahNilai(db, guru, n.id, { judul: "", nilai: 101 })).rejects.toThrow(d.RuleError);
    await d.ubahNilai(db, guru, n.id, { judul: "", nilai: 90 });
    expect((await ambil())?.nilai).toBe(90);
    await d.hapusNilai(db, guru, n.id);
    expect(await ambil()).toBeUndefined();

    await d.catatPertemuan(db, guru, { muridId: anak.id, modulIds: [], catatan: "Catatan salah" });
    const c = (await d.perkembangan(db, admin, anak.id)).catatan.find((x) => x.isi === "Catatan salah")!;
    await expect(d.ubahCatatan(db, guruLain, c.id, "x")).rejects.toThrow(d.AccessError);
    await d.hapusCatatan(db, admin, c.id);

    const p = await d.buatPengumuman(db, admin, { judul: "Salah", isi: "x" });
    await expect(d.hapusPengumuman(db, guru, p)).rejects.toThrow(d.AccessError);
    await d.tandaiDibaca(db, ortu, p);
    await d.hapusPengumuman(db, admin, p);
    expect((await d.listPengumuman(db, admin)).some((x) => x.id === p)).toBe(false);

    await expect(d.absensiTanggal(db, guruLain, s.kelas[0].id, "2026-12-02")).rejects.toThrow(d.AccessError);
    await d.simpanAbsensi(db, guru, s.kelas[0].id, "2026-12-04", [{ muridId: anak.id, status: "sakit" }]);
    expect((await d.absensiTanggal(db, guru, s.kelas[0].id, "2026-12-04")).get(anak.id)).toBe("sakit");
    await d.hapusAbsensi(db, guru, s.kelas[0].id, "2026-12-04");
    expect((await d.absensiTanggal(db, guru, s.kelas[0].id, "2026-12-04")).size).toBe(0);
  });

  it("murid: ganti nama (unik), arsip lalu aktif lagi; akun guru: tidak bisa dihapus bila masih memegang sesi", async () => {
    const admin = sess(s.admin), m = s.murid[2];
    await expect(d.ubahNamaMurid(db, admin, m.id, s.murid[3].nama)).rejects.toThrow(d.RuleError);
    await d.ubahNamaMurid(db, admin, m.id, "Nama Baru.");
    expect((await d.getMurid(db, admin, m.id)).nama).toBe("Nama Baru");
    await d.arsipkanMurid(db, admin, m.id);
    expect((await d.listMuridArsip(db, admin)).some((x) => x.id === m.id)).toBe(true);
    await d.pulihkanMurid(db, admin, m.id);
    expect((await d.getMurid(db, admin, m.id)).aktif).toBe(true);

    await expect(d.aturAktifAkun(db, admin, s.tutors[0].id, false)).rejects.toThrow(/sesi/);
    await expect(d.aturAktifAkun(db, admin, admin.id, false)).rejects.toThrow(d.RuleError);
    const { id } = await d.buatAkun(db, admin, { role: "tutor", nama: "Guru Uji" });
    await d.ubahNamaAkun(db, admin, id, "Guru Uji", "081299990000");
    await d.aturAktifAkun(db, admin, id, false);
    expect((await d.listAkun(db, admin)).find((a) => a.id === id)).toMatchObject({ aktif: false, hp: "081299990000" });
  });
});

describe("login nama berakhiran titik", () => {
  it("nama tersimpan 'Biru W.' tetap bisa masuk, dan 'Vika' tidak tertukar dengan 'Vika.'", async () => {
    const buat = async (nama: string) => {
      const [o] = await db.insert(users).values({ cabangId: s.admin.cabangId, role: "tutor", nama }).returning();
      return o.id;
    };
    const biru = await buat("Biru W."), polos = await buat("Vikatest"), titik = await buat("Vikatest.");
    for (const n of ["Biru W.", "biru w"]) expect((await loginStaf(db, n, "123456")).id).toBe(biru);
    expect((await loginStaf(db, "Vikatest", "123456")).id).toBe(polos);
    expect((await loginStaf(db, "Vikatest.", "123456")).id).toBe(titik);
  });
});

describe("pembukuan", () => {
  const isi = { jenis: "keluar", kategori: "Gaji guru", keterangan: "Kak Dimas", jumlah: 500000, tanggal: "2031-03-31" };
  it("hanya admin", async () => {
    for (const u of [sess(s.ortus[0]), sess(s.tutors[0])]) {
      await expect(d.pembukuan(db, u, "2031-03")).rejects.toThrow(d.AccessError);
      await expect(d.catatKas(db, u, isi)).rejects.toThrow(d.AccessError);
      await expect(d.ubahKas(db, u, 1, isi)).rejects.toThrow(d.AccessError);
      await expect(d.hapusKas(db, u, 1)).rejects.toThrow(d.AccessError);
    }
  });
  it("catat, ubah, hapus, dan hitung per bulan", async () => {
    const a = sess(s.admin);
    const id = await d.catatKas(db, a, isi);
    await d.catatKas(db, a, { ...isi, jenis: "masuk", kategori: "Pendaftaran", jumlah: 800000, tanggal: "2031-03-01" });
    await d.catatKas(db, a, { ...isi, tanggal: "2031-04-01" });
    expect(await d.pembukuan(db, a, "2031-03")).toMatchObject({ masuk: 800000, keluar: 500000, sisa: 300000 });
    await d.ubahKas(db, a, id, { ...isi, jumlah: 900000 });
    expect((await d.pembukuan(db, a, "2031-03")).sisa).toBe(-100000);
    const lain = { ...a, cabangId: a.cabangId + 999 };
    await expect(d.ubahKas(db, lain, id, isi)).rejects.toThrow(d.AccessError);
    await expect(d.hapusKas(db, lain, id)).rejects.toThrow(d.AccessError);
    await d.hapusKas(db, a, id);
    expect((await d.pembukuan(db, a, "2031-03")).keluar).toBe(0);
    for (const x of [{ jumlah: 0 }, { jumlah: 1.5 }, { kategori: "Asal" }, { jenis: "x" }, { tanggal: "2031-99-99" }])
      await expect(d.catatKas(db, a, { ...isi, ...x })).rejects.toThrow(d.RuleError);
  });
  it("SPP dihitung di bulan bayar (WIB), sekali per tagihan, dan hilang bila lunas dibatalkan", async () => {
    const a = sess(s.admin);
    await d.buatTagihan(db, a, { periode: "2032-01", jumlah: 250000, jatuhTempo: "2032-01-10" });
    const t = (await d.listTagihan(db, a)).find((x) => x.periode === "2032-01")!;
    await d.tandaiLunasManual(db, a, t.id);
    // 31 Jan 2032 18.00 UTC = 1 Feb 01.00 WIB
    await db.update(pembayaran).set({ diverifikasiAt: new Date("2032-01-31T18:00:00Z") }).where(eq(pembayaran.tagihanId, t.id));
    await db.insert(pembayaran).values({ cabangId: a.cabangId, tagihanId: t.id, metode: "qris", status: "disetujui", diverifikasiAt: new Date("2032-02-05T03:00:00Z") });
    expect((await d.pembukuan(db, a, "2032-01")).totalSpp).toBe(0);
    const feb = await d.pembukuan(db, a, "2032-02");
    expect(feb.totalSpp).toBe(t.jumlah);
    expect(feb.spp[0].tanggal).toBe("2032-02-01");
    await d.batalLunas(db, a, t.id);
    expect((await d.pembukuan(db, a, "2032-02")).totalSpp).toBe(0);
  });
});
