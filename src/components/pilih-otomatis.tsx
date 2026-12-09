"use client";
/** Select yang langsung mengirim formulirnya saat diganti. */
export function PilihOtomatis(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
