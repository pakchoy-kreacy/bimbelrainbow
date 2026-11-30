// Kerangka yang langsung tampil saat pindah halaman, sementara data dimuat.
export default function Memuat() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat">
      <div className="kerangka h-20" />
      <div className="kerangka h-44" />
      <div className="grid grid-cols-2 gap-3">
        <div className="kerangka h-32" /><div className="kerangka h-32" /><div className="kerangka h-32" /><div className="kerangka h-32" />
      </div>
    </div>
  );
}
