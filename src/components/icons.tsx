// Set ikon garis tebal membulat, dibuat khusus agar senada dengan huruf logo Rainbow Kids.
const P: Record<string, React.ReactNode> = {
  rumah: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6.5 10v9h11v-9" /><path d="M10 19v-5h4v5" /></>,
  kalender: <><rect x="4" y="5.5" width="16" height="14.5" rx="3.5" /><path d="M8 3.5v4M16 3.5v4M4 10.5h16" /><path d="M8.5 14.5h2M13.5 14.5h2" /></>,
  bel: <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  orang: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></>,
  tunas: <><path d="M12 20v-8" /><path d="M12 12c0-3.5-2.5-6-6.5-6 0 3.6 2.6 6 6.5 6Z" /><path d="M12 14c0-3 2.2-5.5 6.5-5.5 0 3.4-2.6 5.5-6.5 5.5Z" /><path d="M7 20h10" /></>,
  catatan: <><rect x="5" y="3.5" width="14" height="17" rx="3" /><path d="M9 8.5h6M9 12h6M9 15.5h3.5" /></>,
  kartu: <><rect x="3.5" y="6" width="17" height="12" rx="3" /><path d="M3.5 10h17M7.5 14.5h3" /></>,
  toa: <><path d="M4 10v4h3l7 4.5V5.5L7 10z" /><path d="M17.5 9a4 4 0 0 1 0 6" /></>,
  chat: <><path d="M5 18.5V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8.5z" /><path d="M9 9.5h6M9 12.5h4" /></>,
  kamera: <><path d="M4 8.5a2 2 0 0 1 2-2h2l1.5-2h5L16 6.5h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="12.5" r="3.2" /></>,
  palet: <><path d="M12 4a8 8 0 1 0 0 16c1.4 0 1.8-1 1.3-2-.6-1.2.2-2.5 1.6-2.5H17a3 3 0 0 0 3-3C20 7.3 16.4 4 12 4Z" /><circle cx="8" cy="11" r="1" /><circle cx="11" cy="7.8" r="1" /><circle cx="15" cy="8.5" r="1" /></>,
  kelas: <><path d="M3.5 9 12 4.5 20.5 9 12 13.5z" /><path d="M7 11v4.5c1.5 1.4 3.2 2 5 2s3.5-.6 5-2V11" /></>,
  centang: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.3 2.4 2.4 4.6-5" /></>,
  grafik: <><path d="M4.5 19.5h15" /><rect x="6" y="11" width="3" height="6" rx="1" /><rect x="10.5" y="7" width="3" height="10" rx="1" /><rect x="15" y="13" width="3" height="4" rx="1" /></>,
  kunci: <><circle cx="8.5" cy="14" r="4" /><path d="m11.5 11 7-7M16 6.5l2 2M14 8.5l1.5 1.5" /></>,
  anak: <><circle cx="12" cy="7" r="3" /><path d="M8 21v-4.5l-2-3 3-2.5h6l3 2.5-2 3V21" /></>,
  lainnya: <><circle cx="6" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18" cy="12" r="1.4" /></>,
  kembali: <><path d="M14.5 6 8.5 12l6 6" /></>,
  unduh: <><path d="M12 4.5v10M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19.5h14" /></>,
  pasang: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M12 7.5v6M9.5 11 12 13.5 14.5 11" /><path d="M11 18.5h2" /></>,
  keluar: <><path d="M14 4.5H7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7" /><path d="m15.5 8.5 3.5 3.5-3.5 3.5M19 12h-9" /></>,
  pensil: <><path d="m5 19 .9-3.9L15.8 5.2a2 2 0 0 1 2.9 2.9L8.9 18.1z" /><path d="m13.8 7.2 3 3" /></>,
  sampah: <><path d="M4.5 7h15M9.5 7V4.5h5V7" /><path d="m6.5 7 .9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12" /><path d="M10.2 11v5.5M13.8 11v5.5" /></>,
  bayar: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><path d="M13 13h3v3M20 13v7h-7v-3M16.5 16.5h.01" /></>,
};

export type NamaIkon = keyof typeof P;

export function Ikon({ n, className = "h-6 w-6" }: { n: NamaIkon; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {P[n]}
    </svg>
  );
}
