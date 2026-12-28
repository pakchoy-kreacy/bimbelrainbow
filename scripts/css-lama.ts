import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import postcss, { type AtRule, type ChildNode, type Declaration } from "postcss";

/**
 * Buat public/lama.css: CSS yang sama untuk browser lama (Chrome < 99, iOS < 15.4) yang mengabaikan @layer.
 * Hanya dimuat oleh browser lama (lihat src/lib/browser-lama.ts), jadi tampilan di HP baru tidak tersentuh.
 */
const akar = path.resolve(import.meta.dirname, "..");
const SISI: Record<string, [string, string]> = {
  "padding-inline": ["padding-left", "padding-right"], "padding-block": ["padding-top", "padding-bottom"],
  "margin-inline": ["margin-left", "margin-right"], "margin-block": ["margin-top", "margin-bottom"],
  "inset-inline": ["left", "right"], "inset-block": ["top", "bottom"],
};
const SATU: Record<string, string> = {
  "padding-inline-start": "padding-left", "padding-inline-end": "padding-right", "margin-block-start": "margin-top", "margin-block-end": "margin-bottom",
  "margin-inline-start": "margin-left", "margin-inline-end": "margin-right",
};
/** Pisah nilai dua sisi di spasi terluar, mis. "calc(a * b) auto". */
const dua = (v: string): [string, string] => {
  const b = postcss.list.space(v);
  return [b[0], b[1] ?? b[0]];
};

async function main() {
  const css = readFileSync(path.join(akar, "src/app/globals.css"), "utf8");
  const c = await compile(css, { base: path.join(akar, "src/app"), onDependency() {} });
  const root = postcss.parse(c.build(new Scanner({ sources: [{ base: path.join(akar, "src"), pattern: "**/*.{ts,tsx}", negated: false }] }).scan()));

  // Nilai awal @property dipasang sebagai variabel biasa.
  const awal: string[] = [];
  root.walkAtRules("property", (p) => {
    p.walkDecls("initial-value", (d) => { awal.push(`${p.params}:${d.value}`); });
    p.remove();
  });
  // Buka @layer; buang yang tidak dipahami browser lama.
  const buka = (a: AtRule) => (a.nodes?.length ? a.replaceWith(a.nodes) : a.remove());
  root.walkAtRules("supports", (a) => { a.remove(); });
  for (let ada = true; ada;) { ada = false; root.walkAtRules("layer", (a) => { ada = true; buka(a); }); }
  // Aturan bersarang (&:hover, @media di dalam aturan) diratakan.
  const ratakan = (r: postcss.Rule) => {
    let setelah: ChildNode = r;
    for (const n of [...(r.nodes ?? [])]) {
      if (n.type === "rule") {
        n.selectors = n.selectors.flatMap((s) => r.selectors.map((i) => (s.includes("&") ? s.replaceAll("&", i) : `${i} ${s}`)));
        setelah.after(n); setelah = setelah.next()!;
        ratakan(n as postcss.Rule);
      } else if (n.type === "atrule") {
        const isi = r.clone({ nodes: [] });
        isi.append(n.nodes ?? []);
        n.removeAll(); n.append(isi);
        setelah.after(n); setelah = setelah.next()!;
        ratakan(isi);
      }
    }
    if (!r.nodes?.length) r.remove();
  };
  root.walkRules((r) => { if (r.parent?.type !== "atrule" || !/keyframes/.test((r.parent as AtRule).name)) ratakan(r); });
  root.walkAtRules("media", (a) => { a.params = a.params.replace(/\(width >= ([^)]+)\)/g, "(min-width: $1)").replace(/\(width < ([^)]+)\)/g, "(max-width: $1)"); });
  root.walkRules((r) => {
    // Satu pemilih yang tidak dikenal membatalkan seluruh aturan, jadi tiap pemilih berdiri sendiri.
    r.selector = r.selector.replace(/:where\(((?:[^()]|\([^()]*\))*)\)/g, "$1");
  });
  // Warna tembus pandang (color-mix) dihitung di sini karena browser lama tidak mengenalnya.
  const variabel = new Map<string, string>();
  root.walkDecls(/^--/, (d) => { if (!variabel.has(d.prop)) variabel.set(d.prop, d.value); });
  const warna = (v: string): string => { const m = v.match(/^var\((--[\w-]+)\)$/); return m ? warna(variabel.get(m[1]) ?? "") : v; };
  const tembus = (v: string) => v.replace(/color-mix\(in \w+, ?((?:[^(),]|\([^()]*\))+?) ([\d.]+)%, ?transparent\)/g, (asli, w: string, p: string) => {
    const h = warna(w).match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
    if (!h) return asli;
    const x = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
    return `rgba(${[0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)).join(", ")}, ${Number(p) / 100})`;
  });
  root.walkDecls((d: Declaration) => {
    d.value = tembus(d.value).replace(/calc\(infinity \* 1px\)/g, "9999px");
    if (d.prop === "opacity") d.value = d.value.replace(/^([\d.]+)%$/, (_, n: string) => String(Number(n) / 100));
    // max(env(...), X): browser tanpa max() memakai X.
    if (/max\(env\(/.test(d.value)) d.cloneBefore({ value: d.value.replace(/max\(env\([^)]*\), ?([^)]+)\)/g, "$1") });
    const sisi = SISI[d.prop];
    if (sisi) { const [a, b] = dua(d.value); d.cloneBefore({ prop: sisi[0], value: a }); d.cloneBefore({ prop: sisi[1], value: b }); d.remove(); return; }
    if (SATU[d.prop]) { d.prop = SATU[d.prop]; return; }
    if (d.prop === "inset") { for (const s of ["top", "right", "bottom", "left"]) d.cloneBefore({ prop: s, value: d.value }); d.remove(); return; }
    if (d.prop === "translate" || d.prop === "scale") {
      const [a, b] = dua(d.value); d.replaceWith(d.clone({ prop: "transform", value: `${d.prop}(${a}, ${b})` })); return;
    }
    if (d.prop === "rotate") d.replaceWith(d.clone({ prop: "transform", value: `rotate(${d.value})` }));
  });
  root.walkRules((r) => {
    if (r.parent?.type === "atrule" && /keyframes/.test((r.parent as AtRule).name)) return;
    if (r.selectors.length > 1) r.replaceWith(r.selectors.map((s) => r.clone({ selector: s })));
  });
  root.prepend(postcss.parse(`*,::before,::after{${awal.join(";")}}`));
  // Browser lama menumpuk huruf pada font variabel, jadi di sini dipakai font terpisah per ketebalan.
  mkdirSync(path.join(akar, "public/font-lama"), { recursive: true });
  const huruf = [400, 700, 800, 900].map((t) => {
    copyFileSync(path.join(akar, `node_modules/@fontsource/nunito/files/nunito-latin-${t}-normal.woff2`), path.join(akar, `public/font-lama/${t}.woff2`));
    return `@font-face{font-family:"Nunito Lama";font-weight:${t};font-display:swap;src:url(/font-lama/${t}.woff2) format("woff2")}`;
  });
  root.walkDecls((d) => { d.value = d.value.replaceAll("var(--font-nunito)", '"Nunito Lama"'); });
  root.prepend(postcss.parse(huruf.join("\n")));
  writeFileSync(path.join(akar, "public/lama.css"), root.toString());
  console.log("public/lama.css dibuat");
}
main().catch((e) => { console.error(e); process.exit(1); });
