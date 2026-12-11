import { seed } from "../data/seed";
import { writeDb } from "../lib/db/store";

async function main(): Promise<void> {
  await writeDb(seed);
  console.log("Seeded data/db.json");
}

void main();
