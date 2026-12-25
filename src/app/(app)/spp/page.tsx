import { Kirim } from "@/components/kirim";
import { PilihFile } from "@/components/pilih-file";
import { Salin } from "@/components/salin";
import { buktiAction } from "@/app/actions";
import { getDb } from "@/db";
import { infoCabang, listMurid, listTagihan } from "@/lib/data";
import { pilihAnak, requireUser } from "@/lib/session";
import { Kosong, Flash, Pilih, Title, rupiah, tglIndo, type SP, periodeIndo } from "@/components/ui";
import { Ikon3D } from "@/components/ikon3d";

const LABEL = { belum: "Belum bayar", menunggu: "Menunggu dicek admin", lunas: "Lunas" } as const;
const WARNA = { belum: "bg-pink-soft text-pink", menunggu: "bg-sun-soft text-[#8a5a00]", lunas: "bg-mint-soft text-mint" } as const;

// Dari SOP Pembayaran SPP Bimba Rainbow Kids Griya Bekasi Permai.
const KETENTUAN = [
  "Cuti atau tidak masuk karena alasan tertentu wajib diinformasikan ke pihak bimbel.",
  "Jika ada tunggakan lebih dari 1 bulan, status anak dapat dinonaktifkan (keluar).",
  "SPP yang sudah dibayar tidak dapat dikembalikan, kecuali ada ketentuan khusus dari pihak yayasan.",
  "Pastikan transfer ke rekening atau QRIS resmi yang tertera di aplikasi ini.",
  "Jangan membagikan bukti transfer kepada pihak yang tidak berkepentingan.",
];

export default async function Spp({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("ortu");
  const sp = await searchParams;
  const db = getDb();
  const anak = await listMurid(db, u);
  const aktif = await pilihAnak(anak, sp.anak);
  const [tagihan, cab] = await Promise.all([aktif ? listTagihan(db, u, aktif.id) : [], infoCabang(db, u)]);
  const harusBayar = tagihan.filter((t) => t.status === "belum");
  const adaBank = !!(cab?.bankNorek);
  const waAdmin = cab?.whatsapp ? `https://wa.me/${cab.whatsapp.replace(/^0/, "62")}` : null;

  return (
    <>
      <Title back="/beranda" ikon="uang">Bayar SPP</Title>
      <Flash err={sp.err} msg={sp.msg} />
      <Pilih anak={anak} aktif={aktif?.id ?? 0} base="/spp" />

      <div className="flex items-center gap-3 rounded-[1.6rem] bg-pink-soft p-4">
        <Ikon3D n="kalender" size={40} />
        <p className="font-bold">Bayar paling lambat <b className="text-pink">tanggal 10 setiap bulan</b>. Terima kasih atas ketepatannya.</p>
      </div>

      {tagihan.length === 0 && <Kosong ikon="uang" judul="Belum ada tagihan">Tagihan {aktif?.nama ?? "anak ini"} akan muncul di sini.</Kosong>}
      <ul className="space-y-3">
        {tagihan.map((t) => (
          <li key={t.id} className="card space-y-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div><div className="font-black">SPP {periodeIndo(t.periode)}</div><div className="text-sm font-semibold text-muted">Jatuh tempo {tglIndo(t.jatuhTempo)}</div></div>
              <div className="text-right"><div className="text-lg font-black">{rupiah(t.jumlah)}</div>
                <span className={`rounded-full px-3 py-1 text-xs font-black ${WARNA[t.status]}`}>{LABEL[t.status]}</span></div>
            </div>
            {t.status === "lunas" && (
              <a href={`/kwitansi/${t.id}`} className="btn btn-soft block w-full text-center">Lihat & unduh kwitansi</a>
            )}
            {t.status === "belum" && (
              <form action={buktiAction} className="space-y-2">
                <input type="hidden" name="tagihanId" value={t.id} /><input type="hidden" name="anak" value={aktif!.id} />
                <PilihFile name="bukti" accept="image/*" label="Pilih screenshot bukti bayar" ikon="kamera" />
                <Kirim className="btn w-full">Kirim bukti ke admin</Kirim>
              </form>
            )}
          </li>
        ))}
      </ul>

      {harusBayar.length > 0 && (
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-black">Cara bayar</h2>
          {adaBank && (
            <div className="rounded-2xl bg-primary-soft p-4">
              <p className="text-sm font-black text-primary">Transfer ke rekening {cab?.bankNama ?? "bank"}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-2xl font-black tracking-wide tabular-nums">{cab?.bankNorek}</span>
                <Salin teks={cab!.bankNorek!} label="Salin nomor" />
              </div>
              {cab?.bankAtasNama && <p className="text-sm font-bold">a.n. {cab.bankAtasNama}</p>}
            </div>
          )}
          {cab?.qrisUrl ? (
            <div className="rounded-2xl bg-bg p-4 text-center">
              <p className="mb-2 text-sm font-black">{adaBank ? "Atau scan QRIS" : "Scan QRIS"}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/qris?v=${encodeURIComponent(cab.qrisUrl)}`} alt="QRIS pembayaran Rainbow Kids" className="mx-auto w-full max-w-xs rounded-2xl border-4 border-white shadow-md" />
            </div>
          ) : !adaBank && (
            <p className="rounded-2xl bg-sun-soft p-4 font-bold">Rekening dan QRIS belum diisi admin. Silakan bayar langsung ke admin bimbel.</p>
          )}
          <ol className="space-y-2">
            {["Pilih metode: transfer rekening atau scan QRIS.", "Bayar sesuai nominal SPP.", "Simpan screenshot bukti transfer yang jelas.",
              "Unggah bukti di tagihan di atas, lalu ketuk Kirim bukti ke admin.", "Admin mengonfirmasi; status berubah menjadi Lunas dan Anda mendapat notifikasi."].map((l, i) => (
              <li key={l} className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sun text-sm font-black">{i + 1}</span><span className="pt-0.5 font-semibold">{l}</span></li>
            ))}
          </ol>
        </section>
      )}

      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Ketentuan cuti & tunggakan</summary>
        <ul className="mt-3 space-y-2">
          {KETENTUAN.map((k) => (
            <li key={k} className="flex gap-3"><Ikon3D n="centang" size={22} className="mt-0.5 shrink-0" /><span className="font-semibold">{k}</span></li>
          ))}
        </ul>
        {waAdmin && <a href={waAdmin} target="_blank" rel="noopener noreferrer" className="btn btn-soft mt-4 w-full">Ada kendala? Chat admin</a>}
      </details>
    </>
  );
}
