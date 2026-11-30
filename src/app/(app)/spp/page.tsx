import { Kirim } from "@/components/kirim";
import { PilihFile } from "@/components/pilih-file";
import { buktiAction } from "@/app/actions";
import { getDb } from "@/db";
import { infoCabang, listMurid, listTagihan } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Flash, Pilih, Title, rupiah, tglIndo, type SP , periodeIndo } from "@/components/ui";

const LABEL = { belum: "Belum bayar", menunggu: "Menunggu verifikasi", lunas: "Lunas" } as const;
const WARNA = { belum: "bg-red-100 text-red-700", menunggu: "bg-amber-100 text-amber-800", lunas: "bg-green-100 text-green-800" } as const;

export default async function Spp({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = await pilihAnak(anak, sp.anak);
  const tagihan = aktif ? await listTagihan(db, u, aktif.id) : [];
  const cab = await infoCabang(db, u);
  const harusBayar = tagihan.filter((t) => t.status === "belum");
  return (
    <>
      <Title back="/beranda" ikon="uang">Bayar SPP</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/spp" />
      {harusBayar.length > 0 && (
        <div className="card space-y-3 p-5">
          <h2 className="font-extrabold">Cara bayar</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Scan QRIS di bawah dengan m-banking atau e-wallet.</li>
            <li>Bayar sesuai nominal tagihan.</li>
            <li>Foto/screenshot bukti bayar, lalu unggah di tagihan.</li>
            <li>Admin memeriksa, lalu status berubah menjadi Lunas.</li>
          </ol>
          {cab?.qrisUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/qris?v=${encodeURIComponent(cab.qrisUrl)}`} alt="QRIS pembayaran Rainbow Kids" className="mx-auto w-full max-w-xs rounded-2xl border-4 border-white shadow-md" />
          ) : (
            <p className="rounded-2xl bg-sun-soft p-4 font-bold">QRIS belum dipasang oleh admin. Silakan bayar langsung ke admin bimbel.</p>
          )}
        </div>
      )}
      {tagihan.length === 0 && <p className="card p-4 text-muted">Belum ada tagihan.</p>}
      <ul className="space-y-3">
        {tagihan.map((t) => (
          <li key={t.id} className="card space-y-3 p-4">
            <div className="flex items-center justify-between">
              <div><div className="font-extrabold">SPP {periodeIndo(t.periode)}</div><div className="text-sm text-muted">Jatuh tempo {tglIndo(t.jatuhTempo)}</div></div>
              <div className="text-right"><div className="text-lg font-extrabold">{rupiah(t.jumlah)}</div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${WARNA[t.status]}`}>{LABEL[t.status]}</span></div>
            </div>
            {t.status === "belum" && (
              <form action={buktiAction} className="space-y-2">
                <input type="hidden" name="tagihanId" value={t.id} /><input type="hidden" name="anak" value={aktif!.id} />
                <PilihFile name="bukti" accept="image/*" label="Pilih foto bukti bayar" ikon="kamera" />
                <Kirim className="btn w-full">Kirim bukti</Kirim>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
