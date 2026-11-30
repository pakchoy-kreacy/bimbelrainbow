import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  // Foto diperkecil di HP sebelum dikirim; batas ini di bawah batas 4,5 MB Vercel.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Gambar sudah kecil (ikon 128px, logo); matikan optimasi gambar Vercel agar tidak memakai kuota.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
