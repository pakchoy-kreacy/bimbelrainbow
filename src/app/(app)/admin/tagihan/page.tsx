import { buatTagihanAction, lunasManualAction, ubahTagihanAction } from "@/app/actions";
import { InputTanggal } from "@/components/input-tanggal";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { hariIni, listTagihan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import Link from "next/link";
import { Flash, Title, rupiah, type SP, periodeIndo } from "@/components/ui";

const LABEL = { belum: "Belum bayar", menunggu: "Menunggu verifikasi", lunas: "Lunas" } as const;

export default async function TagihanAdmin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const semua = await listTagihan(getDb(), u);
  const status = sp.status === "belum" || sp.status === "menunggu" || sp.status === "lunas" ? sp.status : "";
  const daftar = status ? semua.filter((t) => t.status === status) : semua;
  const hitung = (s: string) => semua.filter((t) => t.status === s).length;
  const bulan = hariIni().slice(0, 7);
  return (
    <>
      <Title back="/admin" ikon="uang">Tagihan SPP</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <form action={buatTagihanAction} className="card space-y-3 p-5">
        <h2 className="font-extrabold">Buat tagihan semua murid aktif</h2>
        <div><label className="label" htmlFor="periode">Periode</label><input id="periode" name="periode" type="month" defaultValue={bulan} required className="input" /></div>
        <div><label className="label" htmlFor="jumlah">Nominal umum (Rp)</label><input id="jumlah" name="jumlah" type="number" min={1} step={1000} defaultValue={250000} required className="input" />
          <p className="mt-1 text-sm font-semibold text-muted">Anak yang punya SPP khusus (atur di menu Murid) otomatis memakai nominalnya sendiri.</p></div>
        <div><label className="label" htmlFor="jatuhTempo">Jatuh tempo</label><InputTanggal id="jatuhTempo" name="jatuhTempo" defaultValue={`${bulan}-10`} required /></div>
        <Kirim className="btn w-full">Buat tagihan</Kirim>
      </form>
      <div className="flex flex-wrap gap-2" aria-label="Saring status">
        {([["", `Semua (${semua.length})`], ["belum", `Belum bayar (${hitung("belum")})`], ["menunggu", `Menunggu cek (${hitung("menunggu")})`], ["lunas", `Lunas (${hitung("lunas")})`]] as const).map(([v, t]) => (
          <Link key={v} href={v ? `/admin/tagihan?status=${v}` : "/admin/tagihan"} aria-current={status === v ? "true" : undefined}
            className={`btn btn-sm ${status === v ? "" : "btn-soft"}`}>{t}</Link>
        ))}
      </div>
      {daftar.length === 0 && <p className="card p-4 font-semibold text-muted">{semua.length ? "Tidak ada tagihan dengan status ini." : "Belum ada tagihan. Buat tagihan bulan ini di atas."}</p>}
      <ul className="space-y-2">
        {daftar.map((t) => (
          <li key={t.id} className="card space-y-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <div><div className="font-bold">{t.murid}</div><div className="text-sm text-muted">{periodeIndo(t.periode)} · {rupiah(t.jumlah)} · {LABEL[t.status]}</div></div>
              {t.status !== "lunas" && <form action={lunasManualAction}><input type="hidden" name="id" value={t.id} /><Kirim className="btn btn-sm btn-soft whitespace-nowrap">Lunas tunai</Kirim></form>}
            </div>
            {t.status === "belum" && (
              <details>
                <summary className="cursor-pointer text-xs font-black text-primary">Ubah nominal / hapus</summary>
                <form action={ubahTagihanAction} className="mt-2 flex gap-1.5">
                  <input type="hidden" name="id" value={t.id} />
                  <input name="jumlah" inputMode="numeric" defaultValue={t.jumlah} aria-label={`Nominal ${t.murid}`} className="input !min-h-10 flex-1 !px-3 text-sm" />
                  <Kirim name="aksi" value="simpan" className="btn btn-sm !min-h-10">Simpan</Kirim>
                  <Kirim name="aksi" value="hapus" className="btn btn-sm btn-warn !min-h-10">Hapus</Kirim>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
