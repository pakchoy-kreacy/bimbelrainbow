import Link from "next/link";
import { getDb } from "@/db";
import { dataKwitansi } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { terbilang } from "@/lib/terbilang";
import { periodeIndo, rupiah, tglIndo } from "@/components/ui";
import { Cetak } from "@/components/cetak";

export const metadata = { title: "Kwitansi SPP" };

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] items-end gap-2 max-sm:grid-cols-1 max-sm:gap-0.5">
      <span className="text-sm font-bold text-[#1d4fb8]">{label}</span>
      <span className="border-b border-[#1d8fd8] pb-1 font-bold">{children}</span>
    </div>
  );
}

export default async function Kwitansi({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser("ortu", "admin");
  const { id } = await params;
  let k: Awaited<ReturnType<typeof dataKwitansi>>;
  try {
    k = await dataKwitansi(getDb(), u, Number(id));
  } catch (e) {
    return (
      <main className="mx-auto max-w-md space-y-4 p-6 text-center">
        <p className="card p-5 font-bold">{e instanceof Error ? e.message : "Kwitansi tidak ditemukan."}</p>
        <Link href={u.role === "admin" ? "/admin/tagihan" : "/spp"} className="btn btn-soft inline-block">Kembali</Link>
      </main>
    );
  }
  const kata = terbilang(k.jumlah);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 print:max-w-none print:p-0">
      <div className="flex items-center justify-between print:hidden">
        <Link href={u.role === "admin" ? "/admin/tagihan" : "/spp"} className="font-black text-primary">‹ Kembali</Link>
        <span className="text-sm font-bold text-muted">Kwitansi digital</span>
      </div>

      <article className="relative flex overflow-hidden rounded-2xl border border-[#cfd8e6] bg-white text-[#16233d] shadow-sm print:rounded-none print:shadow-none max-sm:flex-col">
        <aside className="flex shrink-0 items-center gap-3 border-[#1d8fd8] p-4 sm:w-40 sm:flex-col sm:border-r-2 sm:border-dashed max-sm:border-b-2 max-sm:border-dashed">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.jpg" alt="" className="size-16 rounded-xl object-cover sm:size-24" />
          <div className="sm:text-center">
            <p className="font-black leading-tight text-[#1d4fb8]">{k.bimbel}</p>
            {k.alamat && <p className="mt-1 text-[11px] font-semibold leading-snug text-[#4a5a78]">{k.alamat}</p>}
          </div>
        </aside>

        <div className="relative flex-1 space-y-3 p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.jpg" alt="" className="pointer-events-none absolute right-10 top-1/2 size-48 -translate-y-1/2 rounded-full object-cover opacity-[0.07]" />
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-[#1d4fb8]">No. <span className="text-[#16233d]">{k.nomor}</span></p>
            <h1 className="text-2xl font-black italic uppercase tracking-[0.2em] text-[#1d4fb8] sm:text-3xl">Kwitansi</h1>
          </div>

          <Baris label="Telah terima dari">Orang tua / wali {k.murid}</Baris>
          <div className="grid grid-cols-[8.5rem_1fr] items-center gap-2 max-sm:grid-cols-1 max-sm:gap-0.5">
            <span className="text-sm font-bold text-[#1d4fb8]">Uang sebanyak</span>
            <span className="-skew-x-12 rounded bg-[#e3ecff] px-3 py-1.5 font-black italic first-letter:uppercase">{kata} rupiah</span>
          </div>
          <Baris label="Untuk pembayaran">SPP {periodeIndo(k.periode)}</Baris>

          <div className="flex flex-wrap items-end justify-between gap-4 pt-2">
            <div className="space-y-2">
              <div className="-skew-x-12 border-b-2 border-[#1d4fb8] bg-[#e3ecff] px-3 py-1.5">
                <span className="inline-block skew-x-12 text-lg font-black italic text-[#1d4fb8]">Jumlah {rupiah(k.jumlah)}</span>
              </div>
              <p className="text-sm font-bold text-[#4a5a78]">
                Pembayaran via: <span className="ml-1">{k.tunai ? "☑" : "☐"} Cash</span> <span className="ml-2">{k.tunai ? "☐" : "☑"} Transfer</span>
              </p>
            </div>
            <div className="relative text-center text-sm font-bold text-[#4a5a78]">
              <p>Bekasi, {tglIndo(k.tanggal)}</p>
              <p>Penerima</p>
              <span className="mx-auto my-1 inline-block -rotate-12 rounded-lg border-[3px] border-mint px-3 py-0.5 text-xl font-black tracking-widest uppercase text-mint">Lunas</span>
              <p className="font-black text-[#16233d]">( {k.penerima ?? "Admin"} )</p>
            </div>
          </div>
        </div>
      </article>

      <p className="text-center text-xs font-semibold text-muted print:mt-2">
        Kwitansi digital ini sah tanpa tanda tangan basah karena dibuat otomatis setelah pembayaran diverifikasi admin.
      </p>
      <Cetak />
      <p className="text-center text-xs font-semibold text-muted print:hidden">Di layar cetak, pilih “Simpan sebagai PDF”.</p>
    </main>
  );
}
