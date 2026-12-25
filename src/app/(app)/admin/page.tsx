import Image from "next/image";
import Link from "next/link";
import { getDb } from "@/db";
import { dasbor, listKelas } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, type SP } from "@/components/ui";
import { Ikon } from "@/components/icons";
import { Ikon3D, type NamaIkon3D } from "@/components/ikon3d";

export default async function Admin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const db = getDb();
  const [d, kelas] = await Promise.all([dasbor(db, u), listKelas(db, u)]);
  const p = d.persiapan;

  // Langkah persiapan berurutan untuk cabang yang baru mulai.
  const langkah = [
    { t: "Buat akun guru", ok: p.guru > 0, href: "/admin/akun" },
    { t: "Tambah level & modul", ok: p.level > 0 && p.modul > 0, href: "/admin/kelas" },
    { t: "Buat sesi & jadwal", ok: p.kelas > 0 && p.jadwal > 0, href: "/admin/kelas" },
    { t: "Impor murid dari Excel", ok: d.jumlahMurid > 0, href: "/admin/murid" },
    { t: "Buat tagihan SPP", ok: p.tagihan > 0, href: "/admin/tagihan" },
  ];
  const selesai = langkah.filter((l) => l.ok).length;
  const berikut = langkah.find((l) => !l.ok);

  const tugas: { t: string; n: number; href: string; i: NamaIkon3D }[] = [
    { t: "Bukti bayar perlu dicek", n: d.buktiMenunggu, href: "/admin/verifikasi", i: "uang" },
    { t: "Izin/sakit menunggu", n: d.izinMenunggu, href: "/persetujuan", i: "sakit" },
    { t: "Tagihan lewat jatuh tempo", n: d.tunggakan, href: "/admin/tagihan", i: "tunggu" },
  ];
  const adaTugas = tugas.some((x) => x.n > 0);

  return (
    <>
      <Flash err={sp.err} msg={sp.msg} />
      <div className="card flex items-center gap-4 p-5">
        <div className="flex-1">
          <p className="font-bold text-muted">Halo, {u.nama}</p>
          <h1 className="text-[1.45rem] font-black leading-tight">{adaTugas ? "Ada yang perlu dicek hari ini" : "Semua beres hari ini"}</h1>
        </div>
        <Image src="/brand/matahari.png" alt="" width={72} height={72} className="h-16 w-16 -rotate-6 rounded-[1.25rem] border-4 border-white shadow-md" />
      </div>

      {berikut && (
        <section className="card space-y-3 p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-black">Mulai di sini</h2>
            <span className="text-sm font-bold text-muted">{selesai} dari {langkah.length} selesai</span>
          </div>
          <ol className="space-y-2">
            {langkah.map((l, i) => (
              <li key={l.t}>
                <Link href={l.href} className={`flex items-center gap-3 rounded-2xl px-3 py-3 font-bold ${l === berikut ? "bg-sun-soft" : "bg-bg"}`}>
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-black ${l.ok ? "bg-mint-soft text-[#146c43]" : l === berikut ? "bg-sun text-ink" : "bg-line text-muted"}`}>
                    {l.ok ? <Ikon n="centang" className="h-5 w-5" /> : i + 1}
                  </span>
                  <span className={l.ok ? "text-muted line-through" : ""}>{l.t}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="space-y-2">
        {tugas.map((x) => (
          <Link key={x.t} href={x.href} className="card flex items-center gap-3 p-4">
            <span className={`grid h-12 w-12 place-items-center rounded-2xl ${x.n ? "bg-pink-soft" : "bg-bg grayscale-[.5] opacity-70"}`}><Ikon3D n={x.i} size={34} /></span>
            <span className="flex-1 font-bold">{x.t}</span>
            <span className={`text-2xl font-black ${x.n ? "text-pink" : "text-muted"}`}>{x.n}</span>
          </Link>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="font-black">Sesi ({kelas.length}) · {d.jumlahMurid} murid aktif</h2>
          <Link href="/admin/kelas" className="-my-3 px-2 py-3 text-sm font-extrabold text-primary">Kelola</Link>
        </div>
        {kelas.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada sesi. Buat di menu Sesi, atau impor Excel di menu Murid.</p>}
        <ul className="space-y-2">
          {kelas.map((k) => (
            <li key={k.id}><Link href={`/tutor/kelas/${k.id}`} className="card flex items-center justify-between p-4 font-extrabold">{k.nama}<span className="text-sm text-primary">Isi absen & nilai</span></Link></li>
          ))}
        </ul>
      </section>
    </>
  );
}
