import Link from "next/link";
import { buatTagihanAction, lunasManualAction, ubahTagihanAction } from "@/app/actions";
import { InputTanggal } from "@/components/input-tanggal";
import { Kirim } from "@/components/kirim";
import { PilihOtomatis } from "@/components/pilih-otomatis";
import { Ikon } from "@/components/icons";
import { TombolUbah } from "@/components/tombol-ubah";
import { getDb } from "@/db";
import { hariIni, listTagihan } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { Flash, Title, rupiah, periodeIndo } from "@/components/ui";

type SP = Promise<{ err?: string; msg?: string; status?: string; periode?: string; q?: string }>;

const STATUS = {
  belum: { label: "Belum bayar", pill: "bg-pink-soft text-pink", dot: "bg-pink" },
  menunggu: { label: "Perlu dicek", pill: "bg-sun-soft text-[#8a5a00]", dot: "bg-sun-dark" },
  lunas: { label: "Lunas", pill: "bg-mint-soft text-mint", dot: "bg-mint" },
} as const;

export default async function TagihanAdmin({ searchParams }: { searchParams: SP }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const semua = await listTagihan(getDb(), u);
  const bulanIni = hariIni().slice(0, 7);
  const daftarPeriode = [...new Set(semua.map((t) => t.periode))].sort().reverse();
  const periode = sp.periode && daftarPeriode.includes(sp.periode) ? sp.periode : daftarPeriode[0] ?? bulanIni;
  const diPeriode = semua.filter((t) => t.periode === periode);
  const status = sp.status === "belum" || sp.status === "menunggu" || sp.status === "lunas" ? sp.status : "";
  const q = (sp.q ?? "").trim().toLowerCase();
  const daftar = diPeriode.filter((t) => (!status || t.status === status) && (!q || t.murid.toLowerCase().includes(q)))
    .sort((a, b) => ["menunggu", "belum", "lunas"].indexOf(a.status) - ["menunggu", "belum", "lunas"].indexOf(b.status) || a.murid.localeCompare(b.murid));
  const n = (s: string) => diPeriode.filter((t) => t.status === s).length;
  const masuk = diPeriode.filter((t) => t.status === "lunas").reduce((x, t) => x + t.jumlah, 0);
  const total = diPeriode.reduce((x, t) => x + t.jumlah, 0);
  const pct = total ? Math.round((masuk / total) * 100) : 0;
  const url = (o: Record<string, string>) => `/admin/tagihan?${new URLSearchParams({ periode, ...(status ? { status } : {}), ...(q ? { q } : {}), ...o })}`;

  // Ikut dikirim di tiap aksi supaya kembali ke bulan & saringan yang sama.
  const saring = <><input type="hidden" name="periode" value={periode} /><input type="hidden" name="status" value={status} /><input type="hidden" name="q" value={sp.q ?? ""} /></>;

  return (
    <>
      <Title back="/admin" ikon="uang">SPP</Title>
      <Flash err={sp.err} msg={sp.msg} />

      {diPeriode.length > 0 && (
        <section className="card space-y-3 p-5">
          <div className="flex items-center justify-between gap-2">
            <form className="min-w-0">
              <label className="sr-only" htmlFor="periode-pilih">Periode</label>
              <PilihOtomatis id="periode-pilih" name="periode" defaultValue={periode} className="-ml-1 rounded-xl bg-transparent px-1 text-lg font-black outline-none focus:bg-primary-soft">
                {daftarPeriode.map((p) => <option key={p} value={p}>SPP {periodeIndo(p)}</option>)}
              </PilihOtomatis>
              <noscript><button className="btn btn-sm">Lihat</button></noscript>
            </form>
            <span className="text-sm font-black text-mint">{pct}% masuk</span>
          </div>
          <div>
            <div className="text-3xl font-black tabular-nums">{rupiah(masuk)}</div>
            <div className="text-sm font-bold text-muted">dari {rupiah(total)} · {diPeriode.length} tagihan</div>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="bg-mint" style={{ width: `${(n("lunas") / diPeriode.length) * 100}%` }} />
            <div className="bg-sun-dark" style={{ width: `${(n("menunggu") / diPeriode.length) * 100}%` }} />
          </div>
          <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Saring status">
            {(["belum", "menunggu", "lunas"] as const).map((s) => (
              <Link key={s} role="tab" aria-selected={status === s} href={url({ status: status === s ? "" : s })}
                className={`rounded-2xl p-2.5 text-center transition-colors ${status === s ? "bg-primary text-white" : "bg-bg"}`}>
                <div className="text-xl font-black tabular-nums">{n(s)}</div>
                <div className={`text-xs font-bold ${status === s ? "text-white/85" : "text-muted"}`}>{STATUS[s].label}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <details className="card p-5" open={diPeriode.length === 0}>
        <summary className="cursor-pointer text-lg font-black">Buat tagihan bulan baru</summary>
        <form action={buatTagihanAction} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label text-sm" htmlFor="periode">Bulan</label><input id="periode" name="periode" type="month" defaultValue={bulanIni} required className="input" /></div>
            <div><label className="label text-sm" htmlFor="jumlah">Nominal umum</label><input id="jumlah" name="jumlah" type="number" min={1} step={1} defaultValue={250000} required className="input" /></div>
          </div>
          <div><label className="label text-sm" htmlFor="jatuhTempo">Jatuh tempo</label><InputTanggal id="jatuhTempo" name="jatuhTempo" defaultValue={`${bulanIni}-10`} required /></div>
          <p className="text-sm font-semibold text-muted">Anak dengan SPP khusus (menu Murid) otomatis memakai nominalnya sendiri.</p>
          <Kirim className="btn w-full">Buat tagihan</Kirim>
        </form>
      </details>

      {diPeriode.length > 0 && (
        <form role="search" className="relative">
          <input type="hidden" name="periode" value={periode} />{status && <input type="hidden" name="status" value={status} />}
          <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Cari nama anak" aria-label="Cari nama anak" className="input !pl-4" />
        </form>
      )}

      {diPeriode.length > 0 && daftar.length === 0 && <p className="card p-4 font-semibold text-muted">Tidak ada tagihan yang cocok.</p>}
      <ul className="card divide-y divide-line overflow-hidden p-0">
        {daftar.map((t) => {
          const st = STATUS[t.status];
          return (
            <li key={t.id} className="relative">
              <div className="absolute right-3 top-3 z-10 flex gap-1.5">
                <TombolUbah target={`ubah-${t.id}`} label={`Ubah tagihan ${t.murid}`} />
                <form action={ubahTagihanAction}><input type="hidden" name="id" value={t.id} />{saring}
                  {/* Sudah dibayar: tanpa konfirmasi, server langsung menjelaskan alasannya. */}
                  <Kirim name="aksi" value="hapus" title="Hapus" aria-label={`Hapus tagihan ${t.murid}`} className={`grid h-11 w-11 place-items-center rounded-2xl active:scale-90 ${t.status === "belum" ? "bg-[#ffe1e1] text-[#b42318]" : "bg-line/60 text-muted"}`}
                    konfirmasi={t.status === "belum" ? `Hapus tagihan ${t.murid} ${periodeIndo(t.periode)}?` : undefined}><Ikon n="sampah" className="h-5 w-5" /></Kirim></form>
              </div>
              <details className="group">
                <summary className="flex cursor-pointer items-center gap-3 px-4 py-3.5 after:hidden">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft font-black text-primary">{t.murid.charAt(0)}</span>
                  <span className="min-w-0 flex-1 pr-24">
                    <span className="block truncate font-black">{t.murid}</span>
                    <span className="flex items-center gap-1.5 text-xs font-bold text-muted"><span className={`h-2 w-2 rounded-full ${st.dot}`} /><span className="font-black tabular-nums text-ink">{rupiah(t.jumlah)}</span> · {st.label}</span>
                  </span>
                </summary>
                <div className="space-y-2 bg-bg px-4 pb-4 pt-1">
                  {t.status === "menunggu" && <Link href="/admin/verifikasi" className="btn btn-sun w-full">Cek bukti bayar</Link>}
                  {t.status !== "lunas" && (
                    <form action={lunasManualAction}><input type="hidden" name="id" value={t.id} />{saring}<Kirim className="btn w-full">Tandai lunas (bayar tunai)</Kirim></form>
                  )}
                  <form id={`ubah-${t.id}`} action={ubahTagihanAction} className="flex gap-2">
                    <input type="hidden" name="id" value={t.id} />{saring}
                    <input name="jumlah" inputMode="numeric" defaultValue={t.jumlah} aria-label={`Nominal ${t.murid}`} className="input min-w-0 flex-1" />
                    <Kirim name="aksi" value="simpan" className="btn btn-soft !px-4">Simpan</Kirim>
                  </form>
                  {t.status === "lunas" && (
                    <form action={ubahTagihanAction}><input type="hidden" name="id" value={t.id} />{saring}
                      <Kirim name="aksi" value="batal" konfirmasi={`Batalkan lunas ${t.murid}?`} className="btn btn-warn w-full">Batalkan lunas</Kirim></form>
                  )}
                  {t.status === "lunas" && <a href={`/kwitansi/${t.id}`} className="btn btn-soft block w-full text-center">Lihat kwitansi</a>}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
