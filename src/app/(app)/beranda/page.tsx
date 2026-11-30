import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/db";
import { listMurid, listPengumuman, listTagihan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Pilih, type SP } from "@/components/ui";
import { Ikon, type NamaIkon } from "@/components/icons";

type Menu = { href?: string; t: string; i: NamaIkon; warna: string; catatan?: string };

export default async function Beranda({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = anak.find((a) => a.id === Number(sp.anak)) ?? anak[0];
  const q = aktif ? `?anak=${aktif.id}` : "";
  const [tagihan, info] = aktif ? await Promise.all([listTagihan(db, u, aktif.id), listPengumuman(db, u)]) : [[], []];
  const belumBayar = tagihan.filter((t) => t.status === "belum").length;
  const infoBaru = info.filter((p) => !p.dibaca).length;

  const menu: Menu[] = [
    { href: aktif ? `/anak/${aktif.id}` : undefined, t: "Perkembangan Anak", i: "tunas", warna: "bg-mint-soft text-[#146c43]" },
    { href: `/jadwal${q}`, t: "Jadwal Belajar", i: "kalender", warna: "bg-primary-soft text-primary" },
    { href: `/izin${q}`, t: "Izin / Sakit", i: "catatan", warna: "bg-sun-soft text-[#8a5a00]" },
    { href: `/spp${q}`, t: "Pembayaran SPP", i: "kartu", warna: "bg-pink-soft text-pink",
      catatan: belumBayar ? `${belumBayar} belum dibayar` : undefined },
    { href: "/pengumuman", t: "Pengumuman", i: "toa", warna: "bg-primary-soft text-primary",
      catatan: infoBaru ? `${infoBaru} baru` : undefined },
    { href: `/pesan${q}`, t: "Pesan ke Tutor", i: "chat", warna: "bg-mint-soft text-[#146c43]" },
    { t: "Galeri Kegiatan", i: "kamera", warna: "bg-[#f1eefc] text-[#5b45b0]", catatan: "Segera hadir" },
    { t: "Activity Time", i: "palet", warna: "bg-sun-soft text-[#8a5a00]", catatan: "Segera hadir" },
  ];

  return (
    <>
      <Flash err={sp.err} msg={sp.msg} />
      <section className="relative overflow-hidden rounded-[1.75rem] bg-sun-soft p-5 pr-[7.5rem]">
        <p className="font-bold text-[#8a5a00]">Halo, Ayah Bunda!</p>
        <h1 className="mt-1 text-[1.6rem] font-black leading-tight text-ink">
          {aktif ? `Semangat belajar, ${aktif.nama}!` : "Selamat datang!"}
        </h1>
        <p className="mt-1 text-sm font-semibold text-[#6b5320]">Setiap anak punya keistimewaan dan proses tumbuh yang berbeda.</p>
        <Image src="/brand/bintang.png" alt="" width={120} height={120} className="absolute right-4 top-1/2 h-24 w-24 -translate-y-1/2 rotate-6 rounded-[1.75rem] border-4 border-white" />
      </section>

      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/beranda" />
      {!aktif && <p className="card p-4 font-semibold">Belum ada anak yang tertaut ke akun ini. Hubungi admin bimbel.</p>}

      <div className="grid grid-cols-2 gap-3">
        {menu.map((m) => {
          const isi = (
            <>
              <span className={`grid h-14 w-14 place-items-center rounded-2xl ${m.warna}`}><Ikon n={m.i} className="h-7 w-7" /></span>
              <span className="font-extrabold leading-tight">{m.t}</span>
              {m.catatan && <span className={`text-xs font-bold ${m.href ? "text-pink" : "text-muted"}`}>{m.catatan}</span>}
            </>
          );
          return m.href ? (
            <Link key={m.t} href={m.href} className="card flex min-h-36 flex-col items-start justify-between gap-3 p-4 transition active:scale-[.97]">{isi}</Link>
          ) : (
            <div key={m.t} className="card flex min-h-36 flex-col items-start justify-between gap-3 p-4 opacity-60" aria-disabled>{isi}</div>
          );
        })}
      </div>
    </>
  );
}
