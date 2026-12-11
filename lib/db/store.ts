import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { seed } from "@/data/seed";
import { DbSchema, type Db } from "@/lib/schemas/data";

const dbPath = path.join(process.cwd(), "data", "db.json");

export async function readDb(): Promise<Db> {
  try {
    const raw = await readFile(dbPath, "utf8");
    return DbSchema.parse(JSON.parse(raw) as unknown);
  } catch (error) {
    if (isMissingFile(error)) {
      await writeDb(seed);
      return DbSchema.parse(seed);
    }
    throw error;
  }
}

export async function writeDb(db: Db): Promise<void> {
  const validated = DbSchema.parse(db);
  const directory = path.dirname(dbPath);
  await mkdir(directory, { recursive: true });
  const tempPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(validated, null, 2)}\n`, "utf8");
  await rename(tempPath, dbPath);
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
