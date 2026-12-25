"use client";
import { useFormStatus } from "react-dom";

/** Tombol kirim formulir yang langsung menampilkan putaran saat diproses, agar terasa responsif. */
export function Kirim({ children, className = "btn", konfirmasi, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { konfirmasi?: string }) {
  const { pending, data } = useFormStatus();
  // Bila formulir punya beberapa tombol (mis. Setujui/Tolak), putaran hanya di tombol yang diketuk.
  const kena = pending && (!rest.name || data?.get(rest.name) === rest.value);
  return (
    <button {...rest} onClick={(e) => { if (konfirmasi && !window.confirm(konfirmasi)) e.preventDefault(); rest.onClick?.(e); }} className={`${className} relative`} disabled={pending || rest.disabled} aria-busy={kena || undefined}>
      <span className={kena ? "opacity-0" : ""}>{children}</span>
      {kena && (
        <span className="absolute inset-0 grid place-items-center" aria-hidden>
          <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-current border-t-transparent" />
        </span>
      )}
    </button>
  );
}
