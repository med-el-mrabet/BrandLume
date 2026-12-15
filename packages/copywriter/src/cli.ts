/**
 * Live copywriter run (needs Anthropic credentials):
 *   pnpm --filter @banner/copywriter write <profile.json> --lang en|fr|ar
 * Prints the copy JSON (headlines already in BannerSpec shape).
 */
import { readFileSync } from "node:fs";
import { writeCopy } from "./copywriter";

const [file] = process.argv.slice(2).filter((a) => !a.startsWith("--") && !["en", "fr", "ar"].includes(a));
const lang = (process.argv[process.argv.indexOf("--lang") + 1] ?? "en") as "en" | "fr" | "ar";
if (!file) {
  console.error("usage: write <profile.json> --lang en|fr|ar");
  process.exit(2);
}
const copy = await writeCopy({ profile: JSON.parse(readFileSync(file, "utf8")), lang });
console.log(JSON.stringify(copy, null, 2));
