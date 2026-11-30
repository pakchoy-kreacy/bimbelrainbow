import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { AccessError, perkembangan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Progress, Title, tglIndo } from "@/components/ui";

export default async function Perkembangan({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser("ortu", "tutor", "admin");
  const { id } = await params;
  const p = await perkembangan(getDb(), u, Number(id)).catch((e) => {
    if (e instanceof AccessError) return null;
    throw e;
  });
  if (!p) notFound();
  const modulPct = p.modulTotal ? Math.round((p.modulSelesai / p.modulTotal) * 100) : 0;
  const nilaiTerbaru = p.nilai[0];
  const s = p.syaratNaik;
  return (
    <>
      <Title back={u.role === "ortu" ? "/beranda" : "/tutor"} ikon="tunas">{p.murid.nama}</Title>
      <div className="card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <span className="font-bold">Level saat ini</span>
          <span className="rounded-full bg-accent px-3 py-1 font-extrabold">{p.level?.nama ?? "-"}</span>
        </div>
        <Progress value={modulPct} label={`Modul selesai ${p.modulSelesai} dari ${p.modulTotal}`} />
        {s && (
          <p className="text-sm text-muted">
            Syarat naik level: semua modul selesai, rata-rata nilai ≥ {s.nilaiMin}
            {s.rataNilai !== null ? ` (sekarang ${s.rataNilai})` : ""}, kehadiran ≥ {s.hadirMin}%.
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4 text-center"><div className="text-sm text-muted">Nilai tes terbaru</div><div className="text-3xl font-extrabold text-primary">{nilaiTerbaru?.nilai ?? "-"}</div></div>
        <div className="card p-4 text-center"><div className="text-sm text-muted">Kehadiran bulan ini</div><div className="text-3xl font-extrabold text-primary">{p.kehadiranBulanIni === null ? "-" : `${p.kehadiranBulanIni}%`}</div></div>
      </div>
      <div className="card p-5">
        <h2 className="mb-2 font-extrabold">Modul level ini</h2>
        <ul className="space-y-2">
          {p.modul.map((m, i) => (
            <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-bg px-3 py-2">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${m.selesai ? "bg-mint text-white" : "bg-line text-muted"}`}>{i + 1}</span>
              <span className="flex-1 font-bold">{m.nama}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${m.selesai ? "bg-mint-soft text-mint" : "bg-sun-soft text-[#8a5a00]"}`}>{m.selesai ? "Selesai" : "Belum"}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="card p-5">
        <h2 className="mb-2 font-extrabold">Riwayat nilai</h2>
        {p.nilai.length === 0 ? <p className="text-muted">Belum ada nilai.</p> : (
          <ul className="divide-y divide-black/5">
            {p.nilai.map((n) => <li key={n.id} className="flex justify-between py-2"><span>{n.judul} <span className="text-sm text-muted">· {tglIndo(n.tanggal)}</span></span><b>{n.nilai}</b></li>)}
          </ul>
        )}
      </div>
      <div className="card bg-accent-soft p-5">
        <h2 className="mb-1 font-extrabold">Catatan tutor</h2>
        {p.catatanTerbaru ? (<><p>{p.catatanTerbaru.isi}</p><p className="mt-1 text-sm text-muted">{p.catatanTerbaru.tutor} · {tglIndo(p.catatanTerbaru.tanggal)}</p></>) : <p className="text-muted">Belum ada catatan.</p>}
      </div>
    </>
  );
}
