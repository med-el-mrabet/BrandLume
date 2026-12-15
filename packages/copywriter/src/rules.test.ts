/** Offline checks of the copy rules (no API call). `pnpm --filter @banner/copywriter test` */
import assert from "node:assert/strict";
import { validateCopy } from "./rules";
import { toHeadlineParts, type ModelCopy } from "./schema";

const profile = { role: "Senior Analytics Engineer", skills: ["SQL", "dbt", "Snowflake"], achievements: [] };
const styles = ["midnight-glow"];
const base = (over: Partial<ModelCopy>): ModelCopy => ({
  headlines: [
    { before: "Reliable data.", accent: "Clear", after: "dashboards." },
    { before: "Numbers leadership", accent: "trusts.", after: "" },
    { before: "", accent: "Faster", after: "answers from messy pipelines." },
  ],
  eyebrow: "Senior Analytics Engineer", subline: "I turn messy pipelines into trusted numbers.",
  chips: ["SQL", "dbt"], cta: "Book 30 min", style: "midnight-glow", styleReason: "Data, tech.", ...over,
});
const has = (v: string[], re: RegExp) => assert.ok(v.some((x) => re.test(x)), `expected ${re} in:\n${v.join("\n")}`);

assert.deepEqual(validateCopy(base({}), "en", profile, styles), []);
has(validateCopy(base({ headlines: base({}).headlines.slice(0, 2) }), "en", profile, styles), /exactly 3 headlines/);
has(validateCopy(base({ headlines: [{ before: "We build very many great", accent: "reliable", after: "data things today" }, ...base({}).headlines.slice(1)] }), "en", profile, styles), /words, maximum 8/);
has(validateCopy(base({ headlines: [{ before: "Data", accent: "very clear", after: "" }, ...base({}).headlines.slice(1)] }), "en", profile, styles), /ONE word/);
has(validateCopy(base({ subline: "A passionate data ninja." }), "en", profile, styles), /clichés: passionate, ninja/);
has(validateCopy(base({ cta: "Réservez un appel de trente minutes" }), "fr", profile, styles), /cta is \d+ characters/);
has(validateCopy(base({}), "ar", profile, styles), /not in Arabic/);

const ar: ModelCopy = base({
  headlines: [
    { before: "بيانات موثوقة. لوحات", accent: "واضحة.", after: "" },
    { before: "أرقام", accent: "تثق", after: "بها الإدارة" },
    { before: "من Snowflake إلى قرارات", accent: "أسرع", after: "" },
  ],
  eyebrow: "مهندس تحليلات بيانات أول", subline: "أحوّل خطوط البيانات المبعثرة إلى أرقام موثوقة.",
  chips: ["SQL", "dbt", "تحليلات"], cta: "احجز 30 دقيقة", styleReason: "مناسب للتقنية.",
});
assert.deepEqual(validateCopy(ar, "ar", profile, styles), [], "clean Arabic copy (incl. the user's own Latin tool name)");
has(validateCopy({ ...ar, cta: "احجز meeting" }, "ar", profile, styles), /Latin words the user never wrote \(meeting\)/);
has(validateCopy({ ...ar, subline: "أحوّل البيانـــات إلى أرقام." }, "ar", profile, styles), /tatweel/);
has(validateCopy({ ...ar, headlines: [{ before: "بَيَانَاتٌ", accent: "وَاضِحَةٌ", after: "" }, ...ar.headlines.slice(1)] }, "ar", profile, styles), /diacritics; use at most 2/);
has(validateCopy({ ...ar, headlines: [{ before: "من", accent: "Snowflake", after: "إلى القرار" }, ...ar.headlines.slice(1)] }, "ar", profile, styles), /accent word must be an Arabic word/);
has(validateCopy({ ...ar, subline: "شغوف بالبيانات." }, "ar", profile, styles), /clichés: شغوف/);
has(validateCopy(base({ style: "neon" }), "en", profile, styles), /style must be one of/);

assert.deepEqual(toHeadlineParts({ before: "", accent: " Faster ", after: "answers." }), [{ t: "Faster", accent: true }, { t: "answers." }]);
console.log("✓ copy rules: all checks passed");
