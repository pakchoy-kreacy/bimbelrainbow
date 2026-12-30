import Link from "next/link";
import { kasAction } from "@/app/actions";
import { Ikon } from "@/components/icons";
import { Ikon3D } from "@/components/ikon3d";
import { InputTanggal } from "@/components/input-tanggal";
import { Kirim } from "@/components/kirim";
import { TombolUbah } from "@/components/tombol-ubah";
import { Flash, Kosong, Title, periodeIndo, rupiah, tglIndo } from "@/components/ui";
import { getDb } from "@/db";
import { hariIni, KATEGORI_KAS, pembukuan } from "@/lib/data";
import { requireUser } from "@/lib/session";

type Catatan = { id: number; jenis: string; kategori: string; keterangan: string | null; jumlah: number; tanggal: string };

const geserBulan = (b: string, n: number) => {
  const t = new Date(`${b}-01T00:00:00Z`);
  t.setUTCMonth(t.getUTCMonth() + n);
  return t.toISOString().slice(0, 7);
};

function Isian({ c, bulan, tanggal }: { c?: Catatan; bulan: string; tanggal: string }) {
  const k = c?.id ?? "baru";
  return (
    <>
      <input type="hidden" name="bulan" value={bulan} />
      {c && <input type="hidden" name="id" value={c.id} />}
      <div>
        <label className="label text-sm" htmlFor={`kategori-${k}`}>Untuk apa</label>
        <select id={`kategori-${k}`} name="kategori" required defaultValue={c ? `${c.jenis}:${c.kategori}` : ""} className="input">
          <option value="" disabled>Pilih jenis catatan</option>
          <optgroup label="Uang keluar">{KATEGORI_KAS.keluar.map((x) => <option key={x} value={`keluar:${x}`}>{x}</option>)}</optgroup>
          <optgroup label="Uang masuk (selain SPP)">{KATEGORI_KAS.masuk.map((x) => <option key={x} value={`masuk:${x}`}>{x}</option>)}</optgroup>
        </select>
      </div>
      <div>
        <label className="label text-sm" htmlFor={`jumlah-${k}`}>Nominal (rupiah)</label>
        <input id={`jumlah-${k}`} name="jumlah" inputMode="numeric" required autoComplete="off" defaultValue={c?.jumlah} placeholder="Contoh: 150000" className="input" />
      </div>
      <div>
        <label className="label text-sm" htmlFor={`keterangan-${k}`}>Keterangan (boleh kosong)</label>
        <input id={`keterangan-${k}`} name="keterangan" maxLength={200} autoComplete="off" defaultValue={c?.keterangan ?? ""} placeholder="Contoh: spidol dan kertas" className="input" />
      </div>
      <div>
        <label className="label text-sm" htmlFor={`tanggal-${k}`}>Tanggal</label>
        <InputTanggal id={`tanggal-${k}`} name="tanggal" defaultValue={c?.tanggal ?? tanggal} required />
      </div>
    </>
  );
}

export default async function Pembukuan({ searchParams }: { searchParams: Promise<{ err?: string; msg?: string; bulan?: string }> }) {
  const u = await requireUser("admin");
  const sp = await searchParams;
  const kini = hariIni();
  const bulan = /^20\d{2}-(0[1-9]|1[0-2])$/.test(sp.bulan ?? "") ? sp.bulan! : kini.slice(0, 7);
  const p = await pembukuan(getDb(), u, bulan);
  const url = (b: string) => `/admin/pembukuan?bulan=${b}`;
  const panah = "grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary active:scale-90";

  return (
    <>
      <Title back="/profil" ikon="kartu">Pembukuan</Title>
      <Flash err={sp.err} msg={sp.msg} />

      <section className="card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <Link href={url(geserBulan(bulan, -1))} aria-label="Bulan sebelumnya" className={panah}><Ikon n="kembali" /></Link>
          <h2 className="text-lg font-black">{periodeIndo(bulan)}</h2>
          <Link href={url(geserBulan(bulan, 1))} aria-label="Bulan berikutnya" className={panah}><Ikon n="kembali" className="h-6 w-6 rotate-180" /></Link>
        </div>
        <div className="text-center">
          <div className="text-sm font-bold text-muted">{p.sisa < 0 ? "Kurang bulan ini" : "Sisa bulan ini"}</div>
          <div className={`text-3xl font-black tabular-nums ${p.sisa < 0 ? "text-pink" : ""}`}>{rupiah(Math.abs(p.sisa))}</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-mint-soft p-3"><div className="text-sm font-bold text-muted">Uang masuk</div><div className="font-black tabular-nums text-mint">{rupiah(p.masuk)}</div></div>
          <div className="rounded-2xl bg-pink-soft p-3"><div className="text-sm font-bold text-muted">Uang keluar</div><div className="font-black tabular-nums text-pink">{rupiah(p.keluar)}</div></div>
        </div>
      </section>

      <details className="card p-5">
        <summary className="cursor-pointer text-lg font-black">Tambah catatan</summary>
        <form action={kasAction} className="mt-4 space-y-3">
          <Isian bulan={bulan} tanggal={kini.startsWith(bulan) ? kini : `${bulan}-01`} />
          <Kirim className="btn w-full">Simpan</Kirim>
        </form>
      </details>

      <details className="card p-5">
        <summary className="cursor-pointer font-black">SPP masuk <span className="tabular-nums text-mint">{rupiah(p.totalSpp)}</span></summary>
        <p className="mt-2 text-sm font-semibold text-muted">Terisi sendiri dari SPP yang sudah lunas, sesuai tanggal dibayar atau disetujui.</p>
        <ul className="mt-2 divide-y divide-line">
          {p.spp.map((b) => (
            <li key={b.tagihanId} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0"><span className="block truncate font-bold">{b.murid}</span><span className="text-xs font-bold text-muted">{tglIndo(b.tanggal)} · SPP {periodeIndo(b.periode)}</span></span>
              <span className="shrink-0 font-black tabular-nums">{rupiah(b.jumlah)}</span>
            </li>
          ))}
        </ul>
      </details>

      {p.catatan.length === 0 ? (
        <Kosong ikon="catatan" judul="Belum ada catatan">Ketuk Tambah catatan untuk mencatat pengeluaran atau pemasukan lain.</Kosong>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden p-0">
          {p.catatan.map((c) => (
            <li key={c.id} className="relative">
              <div className="absolute right-3 top-3 z-10 flex gap-1.5">
                <TombolUbah target={`kas-${c.id}`} label={`Ubah ${c.kategori}`} />
                <form action={kasAction}>
                  <input type="hidden" name="id" value={c.id} /><input type="hidden" name="bulan" value={bulan} />
                  <Kirim name="aksi" value="hapus" title="Hapus" aria-label={`Hapus ${c.kategori}`} konfirmasi={`Hapus catatan ${c.kategori} ${rupiah(c.jumlah)}?`}
                    className="grid h-11 w-11 place-items-center rounded-2xl bg-[#ffe1e1] text-[#b42318] active:scale-90"><Ikon n="sampah" className="h-5 w-5" /></Kirim>
                </form>
              </div>
              <details>
                <summary className="block cursor-pointer py-3.5 pl-4 pr-28 after:hidden">
                  <span className="block min-w-0">
                    <span className="block font-black">{c.kategori}</span>
                    <span className={`block font-black tabular-nums ${c.jenis === "masuk" ? "text-mint" : "text-pink"}`}>{c.jenis === "masuk" ? "+" : "−"}{rupiah(c.jumlah)}</span>
                    <span className="block break-words text-xs font-bold text-muted">{tglIndo(c.tanggal)}{c.keterangan ? ` · ${c.keterangan}` : ""}</span>
                  </span>
                </summary>
                <form id={`kas-${c.id}`} action={kasAction} className="space-y-3 bg-bg px-4 pb-4 pt-3">
                  <Isian c={c} bulan={bulan} tanggal={c.tanggal} />
                  <Kirim className="btn w-full">Simpan</Kirim>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}

      <a href={`/api/pembukuan?bulan=${bulan}`} className="btn btn-soft flex w-full items-center justify-center gap-2"><Ikon3D n="unduh" size={24} />Unduh Excel</a>
    </>
  );
}
