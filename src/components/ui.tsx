import Link from "next/link";
import { Ikon } from "./icons";

export type SP = Promise<{ err?: string; msg?: string; anak?: string }>;

export function Flash({ err, msg }: { err?: string; msg?: string }) {
  if (!err && !msg) return null;
  return (
    <div role="status" className={`rounded-2xl px-4 py-3 font-bold ${err ? "bg-[#ffe4e4] text-[#b42318]" : "bg-mint-soft text-[#146c43]"}`}>
      {err ?? msg}
    </div>
  );
}

export function Title({ children, back }: { children: React.ReactNode; back?: string }) {
  return (
    <div className="flex items-center gap-3">
      {back && <Link href={back} aria-label="Kembali" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><Ikon n="kembali" /></Link>}
      <h1 className="text-2xl font-black text-ink">{children}</h1>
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
      <div className="h-3 overflow-hidden rounded-full bg-primary-soft" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${v}%` }} />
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
