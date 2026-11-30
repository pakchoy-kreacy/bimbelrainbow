// Awan dan bintang dari poster Bimba Rainbow Kids, digambar ulang sebagai SVG ringan.
function Awan({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 60" className={className} aria-hidden>
      <path fill="#fff" d="M28 56h70a20 20 0 0 0 1-40 26 26 0 0 0-49-6A20 20 0 0 0 28 56Z" />
    </svg>
  );
}

function Bintang({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path fill="#ffcb3d" stroke="#f5b400" strokeWidth="1.2" strokeLinejoin="round"
        d="m12 2.8 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z" />
    </svg>
  );
}

export function SkyDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <Awan className="awan awan-1 absolute -left-6 top-10 w-28 opacity-30" />
      <Awan className="awan awan-2 absolute right-[-1.5rem] top-2 w-36 opacity-25" />
      <Awan className="awan awan-3 absolute bottom-6 right-16 w-20 opacity-20" />
      <Bintang className="absolute right-24 top-6 w-5" />
      <Bintang className="absolute left-1/2 top-16 w-3.5" />
      <Bintang className="absolute bottom-10 left-8 w-4" />
    </div>
  );
}
