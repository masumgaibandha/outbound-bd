/**
 * Exports whole collections to local JSON files before a migration touches
 * them. Canonical Extended JSON (ObjectIds and dates keep their types), one
 * array per collection, so a file restores with:
 *   mongoimport --uri "<uri>" --collection <name> --jsonArray --file <name>.json
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/backup-collections.ts inquiries clients [--out <dir>]
 *
 * Read-only against the database. Writes to `--out`, or by default to
 * `~/outbound-bd-backups/<UTC timestamp>/` — outside the repository, so a
 * backup full of personal data can never be committed. Logs counts and the
 * path only, never document contents.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BSON, MongoClient } from "mongodb";

function parseArgs(argv: string[]): { collections: string[]; outDir: string } {
  const collections: string[] = [];
  let outDir: string | undefined;
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === "--out") {
      outDir = argv[++index];
    } else {
      collections.push(argv[index]);
    }
  }
  if (collections.length === 0) throw new Error("Name at least one collection, e.g. inquiries clients");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return { collections, outDir: path.resolve(outDir ?? path.join(homedir(), "outbound-bd-backups", stamp)) };
}

async function main(): Promise<void> {
  const { collections, outDir } = parseArgs(process.argv.slice(2));
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  if (outDir === repoRoot || outDir.startsWith(`${repoRoot}${path.sep}`)) {
    throw new Error("Refusing to write a backup inside the repository. Choose a folder outside it.");
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI not set");

  const client = new MongoClient(uri);
  await client.connect();
  try {
    await mkdir(outDir, { recursive: true });
    for (const name of collections) {
      const docs = await client.db().collection(name).find({}).toArray();
      const file = path.join(outDir, `${name}.json`);
      await writeFile(file, BSON.EJSON.stringify(docs, undefined, 2, { relaxed: false }), "utf8");
      console.log(`${name}: ${docs.length} document(s) -> ${file}`);
    }
  } finally {
    await client.close();
  }
  console.log(`Backup complete: ${outDir}`);
}

main().catch((error) => {
  console.error("BACKUP_ERROR", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
