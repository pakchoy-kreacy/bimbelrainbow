import { getDb } from "@/db";
import { hariIni, rekap } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, periodeIndo, rupiah } from "@/components/ui";
import { Kirim } from "@/components/kirim";
import { Ikon } from "@/components/icons";

type SP = Promise<{ bulan?: string; kelas?: string; err?: string }>;
const SPP = { belum: ["Belum bayar", "bg-pink-soft text-pink"], menunggu: ["Menunggu cek", "bg-sun-soft text-[#8a5a00]"], lunas: ["Lunas", "bg-mint-soft text-mint"] } as const;

export default async function Rekap({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("tutor", "admin");
  const sp = await searchParams;
  const bulan = /^\d{4}-\d{2}$/.test(sp.bulan ?? "") ? sp.bulan! : hariIni().slice(0, 7);
  const kelasId = Number(sp.kelas) || null;
  const { baris, kelas, spp } = await rekap(getDb(), u, { bulan, kelasId });
  const adaAbsen = baris.filter((b) => b.persenHadir !== null);
  const rataHadir = adaAbsen.length ? Math.round(adaAbsen.reduce((x, b) => x + (b.persenHadir ?? 0), 0) / adaAbsen.length) : null;
  const perhatian = baris.filter((b) => b.alfa >= 2 || (b.rataNilai !== null && b.rataNilai < 70));
  const unduh = `/api/rekap?${new URLSearchParams({ bulan, ...(kelasId ? { kelas: String(kelasId) } : {}) })}`;

  return (
    <>
      <Title ikon="grafik">Rekap {periodeIndo(bulan)}</Title>
      <Flash err={sp.err} />
      <form className="card grid grid-cols-2 gap-2 p-4">
        <div><label className="label text-sm" htmlFor="bulan">Bulan</label><input id="bulan" name="bulan" type="month" defaultValue={bulan} className="input" /></div>
        <div><label className="label text-sm" htmlFor="kelas">Sesi</label>
          <select id="kelas" name="kelas" defaultValue={kelasId ?? 0} className="input">
            <option value={0}>Semua kelas{u.role === "tutor" ? " saya" : ""}</option>
            {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select></div>
        <Kirim className="btn btn-soft col-span-2">Tampilkan</Kirim>
      </form>

      <section className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3"><div className="text-2xl font-black text-primary">{baris.length}</div><div className="text-xs font-bold text-muted">Murid</div></div>
        <div className="card p-3"><div className="text-2xl font-black text-primary">{rataHadir === null ? "-" : `${rataHadir}%`}</div><div className="text-xs font-bold text-muted">Rata-rata hadir</div></div>
        <div className="card p-3"><div className={`text-2xl font-black ${perhatian.length ? "text-pink" : "text-mint"}`}>{perhatian.length}</div><div className="text-xs font-bold text-muted">Perlu perhatian</div></div>
      </section>

      {spp && (
        <section className="card space-y-2 p-4">
          <h2 className="font-black">Administrasi SPP {periodeIndo(bulan)}</h2>
          {spp.jumlahTagihan === 0 ? <p className="text-sm font-semibold text-muted">Belum ada tagihan untuk bulan ini. Buat di menu SPP.</p> : (
            <div className="grid grid-cols-3 gap-2 text-center text-sm font-bold">
              <div className="rounded-2xl bg-mint-soft p-2"><b className="block text-xl text-mint">{spp.lunas}</b>Lunas</div>
              <div className="rounded-2xl bg-sun-soft p-2"><b className="block text-xl text-[#8a5a00]">{spp.menunggu}</b>Menunggu cek</div>
              <div className="rounded-2xl bg-pink-soft p-2"><b className="block text-xl text-pink">{spp.belum}</b>Belum bayar</div>
              <p className="col-span-3 text-left text-muted">Masuk {rupiah(spp.nominalLunas)} · belum masuk {rupiah(spp.nominalBelum)}</p>
            </div>
          )}
        </section>
      )}

      <a href={unduh} className="btn w-full"><Ikon n="unduh" /> Unduh rekap Excel</a>

      {baris.length === 0 && <p className="card p-4 font-semibold text-muted">Belum ada murid di sesi yang dipilih.</p>}
      <ul className="card divide-y divide-line overflow-hidden p-0">
        {baris.map((b) => (
          <li key={`${b.muridId}-${b.kelas}`}><details>
            <summary className="flex cursor-pointer items-center gap-3 px-4 py-3 after:hidden">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft font-black text-primary">{b.murid.charAt(0)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-black">{b.murid}</span>
                <span className="block truncate text-xs font-bold text-muted">
                  Hadir <b className={b.alfa >= 2 ? "text-pink" : "text-ink"}>{b.persenHadir === null ? "-" : `${b.persenHadir}%`}</b> · nilai <b className={b.rataNilai !== null && b.rataNilai < 70 ? "text-pink" : "text-ink"}>{b.rataNilai ?? "-"}</b>
                </span>
              </span>
              {b.spp !== undefined && (b.spp ? <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black ${SPP[b.spp][1]}`}>{SPP[b.spp][0]}</span>
                : <span className="shrink-0 text-xs font-bold text-muted">Tanpa tagihan</span>)}
            </summary>
            <div className="space-y-1 bg-bg px-4 pb-3 pt-1 text-xs font-bold text-muted">
              <p>{b.kelas}</p>
              <p className="text-ink">{b.mapel.reduce((x, m) => x + m.selesai, 0)} modul selesai · {b.jumlahTes} tes</p>
              {b.mapel.length > 0 && <p className="text-ink">{b.mapel.map((m) => `${m.level} ${m.selesai}/${m.total}`).join(" · ")}</p>}
              <p>Hadir {b.hadir} · izin {b.izin} · sakit {b.sakit} · alfa {b.alfa}</p>
            </div>
          </details></li>
        ))}
      </ul>
    </>
  );
}
