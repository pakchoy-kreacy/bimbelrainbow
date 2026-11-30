import { buatTagihanAction, lunasManualAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { hariIni, listTagihan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, rupiah, type SP , periodeIndo } from "@/components/ui";

const LABEL = { belum: "Belum bayar", menunggu: "Menunggu verifikasi", lunas: "Lunas" } as const;

export default async function TagihanAdmin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const daftar = await listTagihan(getDb(), u);
  const bulan = hariIni().slice(0, 7);
  return (
    <>
      <Title back="/admin" ikon="uang">Tagihan SPP</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <form action={buatTagihanAction} className="card space-y-3 p-5">
        <h2 className="font-extrabold">Buat tagihan semua murid aktif</h2>
        <div><label className="label" htmlFor="periode">Periode</label><input id="periode" name="periode" type="month" defaultValue={bulan} required className="input" /></div>
        <div><label className="label" htmlFor="jumlah">Jumlah (Rp)</label><input id="jumlah" name="jumlah" type="number" min={1} step={1000} defaultValue={250000} required className="input" /></div>
        <div><label className="label" htmlFor="jatuhTempo">Jatuh tempo</label><input id="jatuhTempo" name="jatuhTempo" type="date" defaultValue={`${bulan}-10`} required className="input" /></div>
        <Kirim className="btn w-full">Buat tagihan</Kirim>
      </form>
      <ul className="space-y-2">
        {daftar.map((t) => (
          <li key={t.id} className="card flex items-center justify-between gap-2 p-4">
            <div><div className="font-bold">{t.murid}</div><div className="text-sm text-muted">{periodeIndo(t.periode)} · {rupiah(t.jumlah)} · {LABEL[t.status]}</div></div>
            {t.status !== "lunas" && <form action={lunasManualAction}><input type="hidden" name="id" value={t.id} /><Kirim className="btn btn-soft !min-h-10 !px-3 text-sm">Lunas (tunai)</Kirim></form>}
          </li>
        ))}
      </ul>
    </>
  );
}
