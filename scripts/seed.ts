import { getDb } from "../src/db";
import { seed, DEMO_PIN } from "../src/db/seed";

async function main() {
  await seed(getDb());
  console.log(`Seed selesai. Login demo (PIN ${DEMO_PIN}): admin "Bu Sari", guru "Kak Dimas", orang tua = nama anak "Aisyah".`);
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
