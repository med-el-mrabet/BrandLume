import type { Theme } from "../themes/types";
import type { KitSpec } from "./spec";

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
const solid = (css: string) => (css.startsWith("#") ? css : "#cccccc");
/** rgba()/hex text token → opaque hex over the card colour (email clients mishandle rgba). */
function flatten(css: string, over: string): string {
  if (css.startsWith("#")) return css;
  const m = css.match(/rgba?\(([^)]+)\)/);
  if (!m) return "#cccccc";
  const [r, g, b, a = "1"] = m[1].split(",").map((x) => x.trim());
  const bg = [1, 3, 5].map((i) => parseInt(over.slice(i, i + 2), 16));
  const mix = [r, g, b].map((v, i) => Math.round(Number(v) * Number(a) + bg[i] * (1 - Number(a))));
  return `#${mix.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Email signature as email-safe HTML: one 600 px table, inline styles only, web-safe font
 * fallbacks, a solid `bgcolor` under the gradient (Gmail/Outlook drop gradients), no blur,
 * no rgba. The same HTML is rendered to email-signature.png.
 *   photoSrc: URL of the lit 2× photo circle (kit: "email-signature-photo.png").
 *   withQa:   adds data-qa attributes for the renderer's measurements (never in the export).
 */
export function emailSignatureHtml(spec: KitSpec, theme: Theme, opts: { photoSrc?: string; withQa?: boolean } = {}): string {
  const c = theme.colors;
  const card = c.baseTo;
  const text = flatten(c.text, card), muted = flatten(c.textMuted, card), subtle = flatten(c.textSubtle, card);
  const accent = solid(c.accentLight);
  const q = (role: string, kind: "text" | "box") => (opts.withQa ? ` data-qa="${role}" data-qa-kind="${kind}"` : "");
  const p = spec.person;
  const font = "font-family:'Geist','Helvetica Neue',Helvetica,Arial,sans-serif;";
  const domain = p.website ? p.website.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "") : "";
  const links = [
    p.email && `<a href="mailto:${esc(p.email)}" style="color:${muted};text-decoration:none;"${q("contact", "text")}>${esc(p.email)}</a>`,
    p.phone && `<span style="color:${muted};"${q("contact", "text")}>${esc(p.phone)}</span>`,
    p.website && `<a href="${esc(p.website)}" style="color:${accent};text-decoration:none;font-weight:600;"${q("contact", "text")}>${esc(domain)}</a>`,
  ].filter(Boolean);
  const cta = spec.bookCall
    ? `<a href="${esc(p.website ?? "#")}" style="display:inline-block;margin-top:12px;padding:7px 14px;border-radius:999px;background:${solid(c.accent)};color:${solid(c.onAccent)};font-size:12px;font-weight:600;text-decoration:none;${font}"${q("cta", "box")}>${esc(spec.bookCall.cta)} →</a>`
    : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" bgcolor="${card}" style="width:600px;border-collapse:separate;border-radius:16px;background:${card};background-image:linear-gradient(115deg, ${c.baseFrom} 0%, ${c.baseTo} 100%);${font}">
  <tr>
    <td width="148" valign="middle" style="padding:24px 0 24px 28px;">
      ${opts.photoSrc ? `<img src="${esc(opts.photoSrc)}" width="112" height="112" alt="${esc(p.name)}" style="display:block;width:112px;height:112px;border-radius:56px;border:0;"${q("photo", "box")}>` : ""}
    </td>
    <td valign="middle" style="padding:24px 28px 24px 4px;border-left:0;">
      <div style="font-size:20px;line-height:24px;font-weight:700;letter-spacing:-0.3px;color:${text};${font}"${q("name", "text")}>${esc(p.name)}</div>
      <div style="font-size:13px;line-height:18px;color:${subtle};margin-top:2px;${font}"${q("meta", "text")}>${esc(p.role)}${p.company ? ` · ${esc(p.company)}` : ""}</div>
      <div style="height:2px;width:28px;background:${solid(c.accent)};margin:10px 0 9px;line-height:2px;font-size:0;">&nbsp;</div>
      <div style="font-size:13px;line-height:19px;${font}">${links.join(`<span style="color:${subtle};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`)}</div>
      ${cta}
    </td>
  </tr>
</table>`;
}
