"use client";

export function Cetak() {
  return (
    <button type="button" onClick={() => window.print()} className="btn w-full print:hidden">
      Unduh kwitansi (PDF)
    </button>
  );
}
