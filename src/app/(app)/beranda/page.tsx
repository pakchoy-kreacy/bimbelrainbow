import { FotoAnak } from "@/components/foto-anak";
import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/db";
import { getBiodata, jadwalMurid, listMurid, listPengumuman, listTagihan, perkembangan } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Flash, HARI, Pilih, rupiah, type SP, periodeIndo } from "@/components/ui";
import { gayaMapel } from "@/components/mapel";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

type Menu = { href?: string; t: string; i: NamaIkon3D; tile: string; catatan?: string };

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
  const aktif = await pilihAnak(anak, sp.anak);
  const q = aktif ? `?anak=${aktif.id}` : "";
  const [p, { jadwal }, tagihan, info] = aktif
    ? await Promise.all([perkembangan(db, u, aktif.id), jadwalMurid(db, u, aktif.id), listTagihan(db, u, aktif.id), listPengumuman(db, u)])
    : [null, { jadwal: [] }, [], []];

  const belum = tagihan.filter((t) => t.status === "belum");
  const bio = aktif ? (await getBiodata(db, u, aktif.id)).terisi : null;
  const infoBaru = info.filter((x) => !x.dibaca).length;
  const { hari, jam } = sekarangJakarta();
  const berikut = jadwal.find((j) => j.hari > hari || (j.hari === hari && j.jamMulai >= jam)) ?? jadwal[0];

  const menu: Menu[] = [
    { href: aktif ? `/anak/${aktif.id}` : undefined, t: "Perkembangan", i: "tunas", tile: "bg-mint-soft" },
    { href: `/jadwal${q}`, t: "Jadwal belajar", i: "kalender", tile: "bg-primary-soft" },
    { href: `/izin${q}`, t: "Izin / sakit", i: "sakit", tile: "bg-sun-soft" },
    { href: `/spp${q}`, t: "Bayar SPP", i: "uang", tile: "bg-pink-soft", catatan: belum.length ? `${belum.length} belum dibayar` : undefined },
    { href: "/pengumuman", t: "Pengumuman", i: "toa", tile: "bg-primary-soft", catatan: infoBaru ? `${infoBaru} info baru` : undefined },
    { href: `/pesan${q}`, t: "Chat tutor", i: "chat", tile: "bg-mint-soft" },
    { href: "/galeri", t: "Galeri kegiatan", i: "kamera", tile: "bg-[#efeafd]" },
    { href: "/activity", t: "Activity Time", i: "palet", tile: "bg-sun-soft" },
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
          {aktif ? <FotoAnak anakId={aktif.id} ada={!!aktif.fotoFile} versi={aktif.fotoFile ?? ""} bisaUbah={!u.intip} />
            : <Image src="/brand/bintang.png" alt="" width={96} height={96}
              className="absolute -top-1 right-4 h-[5.5rem] w-[5.5rem] rotate-6 rounded-[1.6rem] border-4 border-white shadow-md" />}
        </div>
        {p ? (
          <div className="space-y-4 p-5">
            {p.mapel.length === 0 ? (
              <p className="text-sm font-bold text-muted">Level Baca, Tulis, Hitung belum diatur guru.</p>
            ) : (
              <ul className="space-y-3" aria-label="Perkembangan per mata pelajaran">
                {p.mapel.map((m) => {
                  const g = gayaMapel(m.mapel);
                  const pct = m.modulTotal ? Math.round((m.modulSelesai / m.modulTotal) * 100) : 0;
                  return (
                    <li key={m.mapel} className="flex items-center gap-3">
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${g.tile}`}><Ikon3D n={g.ikon} size={28} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between gap-2 text-sm font-black"><span className={g.teks}>{m.mapel} · <span className="text-ink">{m.level.nama.replace(`${m.mapel} `, "")}</span></span><span className="text-muted">{m.modulSelesai}/{m.modulTotal}</span></span>
                        <span className="mt-1 block h-3 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 4)}%`, background: g.bar }} /></span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-primary-soft p-3">
                <div className="text-2xl font-black text-primary">{p.kehadiranBulanIni === null ? "-" : `${p.kehadiranBulanIni}%`}</div>
                <div className="text-[0.72rem] font-bold text-muted">Hadir bulan ini</div>
              </div>
              <div className="rounded-2xl bg-mint-soft p-3">
                <div className="text-2xl font-black text-mint">{p.nilai[0]?.nilai ?? "-"}</div>
                <div className="text-[0.72rem] font-bold text-muted">Nilai terakhir</div>
              </div>
              <Link href={`/jadwal${q}`} className="rounded-2xl bg-pink-soft p-3 active:scale-95">
                <div className="text-lg font-black leading-7 text-pink">{berikut ? HARI[berikut.hari] : "-"}</div>
                <div className="text-[0.72rem] font-bold text-muted">{berikut ? `Les ${berikut.jamMulai}` : "Belum ada jadwal"}</div>
              </Link>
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

      {aktif && !bio && (
        <Link href={`/biodata?anak=${aktif.id}`} className="flex items-center gap-3 rounded-[1.6rem] bg-sun p-4 shadow-[0_4px_0_var(--sun-dark)]">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/50"><Ikon3D n="catatan" size={34} /></span>
          <span className="flex-1">
            <span className="block font-black">Lengkapi biodata {aktif.nama}</span>
            <span className="text-sm font-bold text-ink/80">Sesuai akta kelahiran · 2 menit</span>
          </span>
        </Link>
      )}

      {belum[0] && (
        <Link href={`/spp${q}`} className="flex items-center gap-3 rounded-[1.6rem] bg-pink p-4 text-white shadow-[0_4px_0_#c22d66]">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/25"><Ikon3D n="uang" size={34} /></span>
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
              <span className="grid h-16 w-16 place-items-center rounded-[1.25rem] bg-white/75 transition-transform duration-200 group-active:scale-90"><Ikon3D n={m.i} size={44} /></span>
              <span>
                <span className="block font-black leading-tight">{m.t}</span>
                {m.catatan && <span className={`text-xs font-black ${m.href ? "text-pink" : "text-muted"}`}>{m.catatan}</span>}
              </span>
            </>
          );
          return m.href ? (
            <Link key={m.t} href={m.href} className={`group tile ${m.tile} flex min-h-36 flex-col justify-between gap-3 p-4 transition-transform duration-150 active:scale-[.96]`}>{isi}</Link>
          ) : (
            <div key={m.t} aria-disabled className={`tile ${m.tile} flex min-h-36 flex-col justify-between gap-3 p-4 opacity-55 grayscale-[.4]`}>{isi}</div>
          );
        })}
      </div>
    </>
  );
}
