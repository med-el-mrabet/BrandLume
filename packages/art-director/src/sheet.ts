/** Contact sheet of every variant (before → after fixes) with scores, as HTML + full-page PNG. */
import { writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { chromium } from "playwright";
import type { DirectorResult, Round } from "./director";
import type { Profile } from "./profile";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const ten = (n: number) => (n / 10).toFixed(1);
const tone = (n: number) => (n >= 75 ? "#0a7d3b" : n >= 50 ? "#a86b00" : "#b42318");

function roundHtml(r: Round, outDir: string, label: string) {
  const crit = r.score.criteria
    .map((c) => `<span title="${esc(c.summary)}" style="color:${tone(c.score)}">${esc(c.id)} ${ten(c.score)}</span>`)
    .join(" · ");
  return `<div class="round"><div class="lbl">${label} — <b style="color:${tone(r.score.overall)}">${ten(r.score.overall)}/10</b>${r.score.hardFail ? ' <span class="bad">HARD FAIL</span>' : ""}</div>
    <img src="${esc(relative(outDir, r.png))}"><div class="crit">${crit}</div></div>`;
}

export async function writeContactSheet(outDir: string, runs: { profile: Profile; result: DirectorResult; judge: string }[]) {
  const sections = runs.map(({ profile, result, judge }) => {
    const rank = new Map(result.top3.map((v, i) => [v.id, i + 1]));
    const cards = result.variants.map((v) => {
      const fixes = v.rounds[0].fixes;
      const r = rank.get(v.id);
      return `<div class="card${r ? " top" : ""}"><div class="head">${r ? `<span class="badge">TOP ${r}</span>` : ""}<b>${v.id}</b> · ${esc(v.layout)} · headline ${v.option + 1}</div>
        ${roundHtml(v.rounds[0], outDir, "before")}
        ${fixes.length ? `<div class="fixes">fixes: ${fixes.map((f) => `<code>${esc(f.field)}=${esc(JSON.stringify(f.value))}</code> <i>${esc(f.reason)}</i>`).join("<br>")}</div>` : '<div class="fixes">no fixes needed</div>'}
        ${v.rounds[1] ? roundHtml(v.rounds[1], outDir, "after") : ""}</div>`;
    }).join("");
    return `<section><h2>${esc(profile.name)} — ${esc(profile.role)} <small>(${esc(profile.language)}; copy: ${esc(result.copy.source)}; judge: ${esc(judge)})</small></h2>
      <div class="opts">${result.copy.options.map((o, i) => `${i + 1}. ${esc(o.headline)} <i>[${esc(o.accentWord)}]</i>`).join(" &nbsp; ")}</div>
      <div class="grid">${cards}</div></section>`;
  }).join("");
  const html = `<!doctype html><meta charset="utf-8"><title>Art director contact sheet</title>
  <style>body{font:13px system-ui;margin:24px;background:#f4f4f2;color:#111;width:1760px}h2{margin:28px 0 4px;font-size:19px}small{color:#666;font-weight:400}
  .opts{color:#333;margin-bottom:10px}.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}
  .card{background:#fff;border:1px solid #ddd;border-radius:8px;padding:10px}.card.top{border:2px solid #0a7d3b}
  .badge{background:#0a7d3b;color:#fff;border-radius:4px;padding:1px 6px;margin-right:6px;font-size:11px}
  .round img{width:100%;border-radius:4px;display:block;margin:4px 0}.crit{font-size:11px;line-height:1.5}
  .fixes{font-size:11px;color:#444;margin:6px 0;padding:6px;background:#f6f6f6;border-radius:4px}.bad{color:#b42318;font-weight:700}
  .lbl{margin-top:6px}</style>${sections}`;
  const htmlPath = join(outDir, "contact-sheet.html");
  writeFileSync(htmlPath, html);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1808, height: 1000 } });
    await page.goto(`file://${htmlPath}`);
    await page.waitForLoadState("load");
    await page.screenshot({ path: join(outDir, "contact-sheet.png"), fullPage: true });
  } finally {
    await browser.close();
  }
  return htmlPath;
}
