import Image from "next/image";
import { Kirim } from "@/components/kirim";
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
      <Title back="/beranda" ikon="uang">Pembayaran SPP</Title>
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
          <Image src={cab?.qrisUrl ?? "/qris.svg"} alt="QRIS Rainbow Kids" width={240} height={240} className="mx-auto rounded-2xl border" unoptimized />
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
                <label className="label" htmlFor={`b${t.id}`}>Unggah bukti bayar</label>
                <input id={`b${t.id}`} name="bukti" type="file" accept="image/*" required className="input !pt-2.5" />
                <Kirim className="btn w-full">Kirim bukti</Kirim>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
