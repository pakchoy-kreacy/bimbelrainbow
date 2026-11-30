import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/db";
import { jadwalMurid, listMurid, listPengumuman, listTagihan, perkembangan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, HARI, Pilih, Progress, rupiah, type SP , periodeIndo } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/icons";

type Menu = { href?: string; t: string; i: NamaIkon; tile: string; ikon: string; catatan?: string };

/** Hari (1=Senin..7=Minggu) dan jam sekarang di Jakarta. */
function sekarangJakarta() {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false });
  const parts = Object.fromEntries(f.formatToParts(new Date()).map((p) => [p.type, p.value]));
  const hari = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday) + 1;
  return { hari, jam: `${parts.hour}:${parts.minute}` };
}

export default async function Beranda({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = anak.find((a) => a.id === Number(sp.anak)) ?? anak[0];
  const q = aktif ? `?anak=${aktif.id}` : "";
  const [p, jadwal, tagihan, info] = aktif
    ? await Promise.all([perkembangan(db, u, aktif.id), jadwalMurid(db, u, aktif.id), listTagihan(db, u, aktif.id), listPengumuman(db, u)])
    : [null, [], [], []];

  const belum = tagihan.filter((t) => t.status === "belum");
  const infoBaru = info.filter((x) => !x.dibaca).length;
  const { hari, jam } = sekarangJakarta();
  const berikut = jadwal.find((j) => j.hari > hari || (j.hari === hari && j.jamMulai >= jam)) ?? jadwal[0];
  const modulPct = p && p.modulTotal ? Math.round((p.modulSelesai / p.modulTotal) * 100) : 0;

  const menu: Menu[] = [
    { href: aktif ? `/anak/${aktif.id}` : undefined, t: "Perkembangan", i: "tunas", tile: "bg-mint-soft", ikon: "text-mint" },
    { href: `/jadwal${q}`, t: "Jadwal Belajar", i: "kalender", tile: "bg-primary-soft", ikon: "text-primary" },
    { href: `/izin${q}`, t: "Izin / Sakit", i: "catatan", tile: "bg-sun-soft", ikon: "text-[#a06a00]" },
    { href: `/spp${q}`, t: "Bayar SPP", i: "kartu", tile: "bg-pink-soft", ikon: "text-pink", catatan: belum.length ? `${belum.length} belum dibayar` : undefined },
    { href: "/pengumuman", t: "Pengumuman", i: "toa", tile: "bg-primary-soft", ikon: "text-primary", catatan: infoBaru ? `${infoBaru} info baru` : undefined },
    { href: `/pesan${q}`, t: "Chat Tutor", i: "chat", tile: "bg-mint-soft", ikon: "text-mint" },
    { t: "Galeri Kegiatan", i: "kamera", tile: "bg-[#efeafd]", ikon: "text-[#6a4fc4]", catatan: "Segera hadir" },
    { t: "Activity Time", i: "palet", tile: "bg-sun-soft", ikon: "text-[#a06a00]", catatan: "Segera hadir" },
  ];

  return (
    <>
      <Flash err={sp.err} msg={sp.msg} />

      {/* Kartu utama: siapa anaknya, di level mana, seberapa jauh. */}
      <section className="card overflow-hidden">
        <div className="relative bg-sun-soft px-5 pb-5 pt-4">
          <p className="text-sm font-black text-[#a06a00]">Halo, Ayah Bunda!</p>
          <h1 className="mt-0.5 pr-24 text-[1.55rem] font-black leading-tight">
            {aktif ? `Semangat belajar, ${aktif.nama}!` : "Selamat datang!"}
          </h1>
          <Image src="/brand/bintang.png" alt="" width={96} height={96}
            className="absolute -top-1 right-4 h-[5.5rem] w-[5.5rem] rotate-6 rounded-[1.6rem] border-4 border-white shadow-md" />
        </div>
        {p ? (
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-muted">Level sekarang</span>
              <span className="rounded-full bg-sun px-3 py-1 text-sm font-black">{p.level?.nama ?? "Belum ada level"}</span>
            </div>
            <Progress value={modulPct} label={`Modul ${p.modulSelesai} dari ${p.modulTotal} selesai`} />
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-primary-soft p-3">
                <div className="text-2xl font-black text-primary">{p.kehadiranBulanIni === null ? "-" : `${p.kehadiranBulanIni}%`}</div>
                <div className="text-[0.72rem] font-bold text-muted">Hadir bulan ini</div>
              </div>
              <div className="rounded-2xl bg-mint-soft p-3">
                <div className="text-2xl font-black text-mint">{p.nilai[0]?.nilai ?? "-"}</div>
                <div className="text-[0.72rem] font-bold text-muted">Nilai terakhir</div>
              </div>
              <div className="rounded-2xl bg-pink-soft p-3">
                <div className="text-lg font-black leading-7 text-pink">{berikut ? HARI[berikut.hari] : "-"}</div>
                <div className="text-[0.72rem] font-bold text-muted">{berikut ? `Les ${berikut.jamMulai}` : "Belum ada jadwal"}</div>
              </div>
            </div>
            {p.catatanTerbaru && (
              <Link href={`/anak/${p.murid.id}`} className="block rounded-2xl bg-bg p-3">
                <div className="text-xs font-black text-muted">Catatan {p.catatanTerbaru.tutor}</div>
                <p className="line-clamp-2 font-semibold">{p.catatanTerbaru.isi}</p>
              </Link>
            )}
          </div>
        ) : (
          <p className="p-5 font-semibold text-muted">Belum ada anak yang tertaut ke akun ini. Hubungi admin bimbel.</p>
        )}
      </section>

      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/beranda" />

      {belum[0] && (
        <Link href={`/spp${q}`} className="flex items-center gap-3 rounded-[1.6rem] bg-pink p-4 text-white shadow-[0_4px_0_#c22d66]">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/20"><Ikon n="kartu" /></span>
          <span className="flex-1">
            <span className="block font-black">SPP {periodeIndo(belum[0].periode)} belum dibayar</span>
            <span className="text-sm font-bold text-white/90">{rupiah(belum[0].jumlah)} · ketuk untuk bayar</span>
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3">
        {menu.map((m) => {
          const isi = (
            <>
              <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-white ${m.ikon}`}><Ikon n={m.i} className="h-7 w-7" /></span>
              <span>
                <span className="block font-black leading-tight">{m.t}</span>
                {m.catatan && <span className={`text-xs font-black ${m.href ? "text-pink" : "text-muted"}`}>{m.catatan}</span>}
              </span>
            </>
          );
          return m.href ? (
            <Link key={m.t} href={m.href} className={`tile ${m.tile} flex min-h-32 flex-col justify-between gap-3 p-4 transition active:scale-[.97]`}>{isi}</Link>
          ) : (
            <div key={m.t} aria-disabled className={`tile ${m.tile} flex min-h-32 flex-col justify-between gap-3 p-4 opacity-55`}>{isi}</div>
          );
        })}
      </div>
    </>
  );
}
