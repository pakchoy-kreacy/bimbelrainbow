import { verifikasiAction } from "@/app/actions";
import { Kirim } from "@/components/kirim";
import { getDb } from "@/db";
import { listPembayaranMenunggu } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Kosong, Flash, Title, rupiah, tglIndo, type SP , periodeIndo } from "@/components/ui";

export default async function Verifikasi({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const antre = await listPembayaranMenunggu(getDb(), u);
  return (
    <>
      <Title back="/admin" ikon="centang">Verifikasi pembayaran</Title>
      <Flash err={sp.err} msg={sp.msg} />
      {antre.length === 0 && <Kosong ikon="centang" judul="Semua sudah dicek">Bukti bayar baru dari orang tua akan muncul di sini.</Kosong>}
      <ul className="space-y-3">
        {antre.map((p) => (
          <li key={p.id} className="card space-y-3 p-4">
            <div className="flex justify-between"><div><div className="font-extrabold">{p.murid}</div><div className="text-sm text-muted">SPP {periodeIndo(p.periode)} · dikirim {tglIndo(p.createdAt)}</div></div><b>{rupiah(p.jumlah)}</b></div>
            {p.bukti && (
              <a href={`/api/bukti/${p.bukti}`} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/bukti/${p.bukti}`} alt={`Bukti bayar ${p.murid}`} className="max-h-72 w-full rounded-2xl border object-contain" />
              </a>
            )}
            <form action={verifikasiAction} className="space-y-2">
              <input type="hidden" name="id" value={p.id} />
              <input name="catatan" placeholder="Catatan bila ditolak (opsional)" aria-label="Catatan" className="input" />
              <div className="flex gap-2">
                <Kirim name="keputusan" value="setuju" className="btn flex-1">Nominal sesuai: Lunas</Kirim>
                <Kirim name="keputusan" value="tolak" className="btn btn-warn flex-1">Tolak</Kirim>
              </div>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}
