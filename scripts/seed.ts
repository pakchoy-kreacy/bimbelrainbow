import { getDb } from "../src/db";
import { seed, DEMO_PIN } from "../src/db/seed";

async function main() {
  await seed(getDb());
  console.log(`Seed selesai. Login demo (PIN ${DEMO_PIN}): admin 0811000001, tutor 0812000010, ortu 0813000001.`);
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
