import { Toast } from "./toast";
import Link from "next/link";
import { Ikon } from "./icons";
import { Ikon3D, type NamaIkon3D } from "./ikon3d";

export type SP = Promise<{ err?: string; msg?: string; anak?: string; buka?: string; status?: string }>;

export function Flash({ err, msg }: { err?: string; msg?: string }) {
  if (!err && !msg) return null;
  return <Toast err={err} msg={msg} />;
}

export function Title({ children, back, ikon }: { children: React.ReactNode; back?: string; ikon?: NamaIkon3D }) {
  return (
    <div className="card flex items-center gap-3 p-3 pr-4">
      {back ? (
        <Link href={back} aria-label="Kembali" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary active:scale-90"><Ikon n="kembali" /></Link>
      ) : <span className="w-1" />}
      <h1 className="flex-1 text-xl font-black text-ink">{children}</h1>
      {ikon && <Ikon3D n={ikon} size={44} className="-my-2 rotate-6" />}
    </div>
  );
}

/** Keadaan kosong: ikon, judul singkat, dan arahan langkah berikutnya. */
export function Kosong({ ikon, judul, children }: { ikon: NamaIkon3D; judul: string; children?: React.ReactNode }) {
  return (
    <div className="card p-6 text-center">
      <Ikon3D n={ikon} size={64} className="mx-auto" />
      <p className="mt-2 font-black">{judul}</p>
      {children && <p className="text-sm font-semibold text-muted">{children}</p>}
    </div>
  );
}

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
export const HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const tglIndo = (t: string | Date) =>
  new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });

export function Progress({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div>
      {label && <div className="mb-1 flex justify-between text-sm font-semibold"><span>{label}</span><span>{v}%</span></div>}
      <div className="h-4 overflow-hidden rounded-full bg-primary-soft" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--sky-1),var(--primary))]" style={{ width: `${Math.max(v, 4)}%` }} />
      </div>
    </div>
  );
}

export function Pilih({ anak, aktif, base }: { anak: { id: number; nama: string }[]; aktif: number; base: string }) {
  if (anak.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {anak.map((a) => (
        <Link key={a.id} href={`${base}?anak=${a.id}`}
          aria-current={a.id === aktif ? "true" : undefined}
          className={`btn btn-sm ${a.id === aktif ? "" : "btn-soft"}`}>{a.nama}</Link>
      ))}
    </div>
  );
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
/** "2026-11" -> "November 2026" */
export const periodeIndo = (p: string) => `${BULAN.at(Number(p.slice(5, 7)) - 1) ?? ""} ${p.slice(0, 4)}`.trim();
