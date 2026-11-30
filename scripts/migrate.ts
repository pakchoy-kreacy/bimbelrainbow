import { getDb } from "../src/db";
import { migrateDb } from "../src/db/migrate";

async function main() {
  await migrateDb(getDb());
  console.log("Migrasi selesai.");
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
