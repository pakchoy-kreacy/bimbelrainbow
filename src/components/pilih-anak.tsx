"use client";
import { useState } from "react";

/** Masuk orang tua tanpa mengetik: pilih kelas, lalu pilih nama anak. */
export function PilihAnak({ data }: { data: { kelas: string; anak: string[] }[] }) {
  const [kelas, setKelas] = useState(data.length === 1 ? data[0].kelas : "");
  const anak = data.find((d) => d.kelas === kelas)?.anak ?? [];
  return (
    <>
      <div>
        <label className="label" htmlFor="kelas">Kelas</label>
        <select id="kelas" value={kelas} onChange={(e) => setKelas(e.target.value)} className="input" required>
          <option value="" disabled>Pilih kelas</option>
          {data.map((d) => <option key={d.kelas} value={d.kelas}>{d.kelas}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="nama">Nama anak</label>
        <select key={kelas} id="nama" name="nama" defaultValue="" className="input" required disabled={!kelas}>
          <option value="" disabled>{kelas ? "Pilih nama anak" : "Pilih kelas dulu"}</option>
          {anak.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
    </>
  );
}
