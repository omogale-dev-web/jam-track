// Creates the three student profiles and prints their access codes ONCE.
//   npm run setup                    create any missing profiles
//   npm run setup -- --reset Palak   issue a new code (signs that student out)
import { createClient } from "@supabase/supabase-js";
import { generateAccessCode, hashCode } from "../src/lib/code-hash";
import { STUDENT_NAMES } from "../src/lib/types";

async function main() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  }
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const args = process.argv.slice(2);
  const reset = args[0] === "--reset" ? args[1] : undefined;
  if (args.length && !(STUDENT_NAMES as readonly string[]).includes(reset ?? "")) {
    throw new Error(`Usage: npm run setup -- --reset <${STUDENT_NAMES.join("|")}>`);
  }

  const { data, error } = await db.from("students").select("name,session_version");
  if (error) throw new Error(`${error.message} (did you run supabase/schema.sql?)`);

  const issued: [string, string][] = [];
  for (const name of STUDENT_NAMES) {
    const existing = data.find((s) => s.name === name);
    if (existing && reset !== name) continue;
    const code = generateAccessCode();
    const result = existing
      ? await db.from("students").update({ code_hash: hashCode(code), session_version: existing.session_version + 1 }).eq("name", name)
      : await db.from("students").insert({ name, code_hash: hashCode(code) });
    if (result.error) throw new Error(result.error.message);
    issued.push([name, code]);
  }

  if (!issued.length) return console.log("All three profiles already exist. Use --reset <name> to issue a new code.");
  console.log("\nGive each student their own code. Codes are stored hashed and cannot be shown again.\n");
  for (const [name, code] of issued) console.log(`  ${name.padEnd(8)} ${code}`);
  console.log("");
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
