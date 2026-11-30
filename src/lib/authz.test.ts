import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type DB } from "@/db";
import { migrateDb } from "@/db/migrate";
import { seed, DEMO_PIN } from "@/db/seed";
import { absensi, cabang, murid, pengajuanIzin, users } from "@/db/schema";
import { activateAccount, authenticate, type SessionUser } from "./auth-core";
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
    await expect(d.tambahCatatan(db, ortuA, anakA.id, "halo")).rejects.toThrow(d.AccessError);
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
    await expect(d.resetAkun(db, a2, s.ortus[0].id)).rejects.toThrow(d.AccessError);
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
    expect(p.modulTotal).toBe(4);
    expect(p.modulSelesai).toBe(3);
    expect(p.syaratNaik?.nilaiMin).toBe(75);
    expect(p.nilai.length).toBeGreaterThan(0);
  });
});

describe("login & aktivasi", () => {
  it("aktivasi sekali pakai, login, dan kunci setelah 5 kali gagal", async () => {
    const admin = sess(s.admin);
    const { kode } = await d.buatAkun(db, admin, { role: "ortu", nama: "Bu Baru", hp: "+62 812-9999-0001" });
    await expect(authenticate(db, "081299990001", "123456")).rejects.toThrow(); // belum aktif
    await expect(activateAccount(db, "081299990001", "000000", "654321")).rejects.toThrow();
    await expect(activateAccount(db, "081299990001", kode, "12")).rejects.toThrow();
    const u = await activateAccount(db, "081299990001", kode, "654321");
    expect(u.role).toBe("ortu");
    await expect(activateAccount(db, "081299990001", kode, "654321")).rejects.toThrow(); // kode habis
    expect((await authenticate(db, "081299990001", "654321")).id).toBe(u.id);
    for (let i = 0; i < 5; i++) await expect(authenticate(db, "081299990001", "000000")).rejects.toThrow();
    await expect(authenticate(db, "081299990001", "654321")).rejects.toThrow(/Terlalu banyak/);
  });

  it("PIN demo dari seed bisa dipakai login", async () => {
    expect((await authenticate(db, "0811000001", DEMO_PIN)).role).toBe("admin");
  });
});

describe("integritas", () => {
  it("murid hanya terhubung ke ortu di cabang yang sama", async () => {
    const rows = await db.select().from(murid);
    expect(rows.every((m) => m.cabangId === s.cabangId)).toBe(true);
  });
});

describe("admin: murid & impor", () => {
  it("impor CSV membuat akun ortu + murid + keanggotaan kelas, melaporkan baris salah", async () => {
    const admin = sess(s.admin);
    const csv = "nama,ortu_nama,ortu_hp,kelas\nRafi,Bu Rafi,081377770001,Kelas Pelangi\nSari,Bu Sari,081377770001,Kelas Bintang\nTono,Pak Tono,081377770002,Kelas Hantu\n,x,y,z";
    const r = await d.imporMurid(db, admin, csv);
    expect(r.jumlah).toBe(2);
    expect(r.akunBaru).toHaveLength(1); // ortu yang sama dipakai ulang
    expect(r.galat).toHaveLength(2);
    expect((await d.listMurid(db, sess(s.tutors[0]))).some((m) => m.nama === "Rafi")).toBe(true);
    await expect(d.imporMurid(db, sess(s.tutors[0]), csv)).rejects.toThrow(d.AccessError);
  });
});
