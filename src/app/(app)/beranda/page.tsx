import Link from "next/link";
import { getDb } from "@/db";
import { listMurid } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Pilih, type SP } from "@/components/ui";

export default async function Beranda({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const anak = await listMurid(getDb(), u);
  const aktif = anak.find((a) => a.id === Number(sp.anak)) ?? anak[0];
  const q = aktif ? `?anak=${aktif.id}` : "";
  const menu = [
    { href: aktif ? `/anak/${aktif.id}` : "#", t: "Perkembangan Anak", i: "🌱" },
    { href: `/jadwal${q}`, t: "Jadwal Belajar", i: "📅" },
    { href: `/izin${q}`, t: "Izin / Sakit", i: "📝" },
    { href: `/spp${q}`, t: "Pembayaran SPP", i: "💳" },
    { href: "/pengumuman", t: "Pengumuman", i: "📣" },
    { href: `/pesan${q}`, t: "Pesan ke Tutor", i: "💬" },
    { href: "#", t: "Galeri Kegiatan", i: "📷", soon: true },
    { href: "#", t: "Activity Time", i: "🎨", soon: true },
  ];
  return (
    <>
      <div>
        <p className="text-sm font-bold text-pink">RAINBOW KIDS</p>
        <h1 className="text-2xl font-extrabold">Halo, {u.nama}!</h1>
      </div>
      <Flash err={sp.err} msg={sp.msg} />
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/beranda" />
      <div className="rounded-3xl bg-accent-soft p-5">
        <h2 className="text-xl font-extrabold text-amber-800">{aktif ? `Semangat belajar, ${aktif.nama}!` : "Selamat belajar!"}</h2>
        <p className="text-amber-900/80">Setiap anak memiliki keistimewaan dan proses tumbuh yang berbeda.</p>
      </div>
      {!aktif && <p className="card p-4">Belum ada anak yang tertaut ke akun Anda. Hubungi admin bimbel.</p>}
      <div className="grid grid-cols-2 gap-3">
        {menu.map((m) => m.soon ? (
          <div key={m.t} className="card flex min-h-28 flex-col items-center justify-center gap-1 p-3 text-center opacity-60">
            <span className="text-3xl" aria-hidden>{m.i}</span><span className="font-bold">{m.t}</span><span className="text-xs text-muted">Segera hadir</span>
          </div>
        ) : (
          <Link key={m.t} href={m.href} className="card flex min-h-28 flex-col items-center justify-center gap-1 p-3 text-center">
            <span className="text-3xl" aria-hidden>{m.i}</span><span className="font-bold">{m.t}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
