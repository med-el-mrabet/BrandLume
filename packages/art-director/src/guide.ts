/** Printable upload guide (A4 PDF) shipped in every kit ZIP, in the user's language. */

export type GuideFile = { kind: "banner" | "profile" | "featured" | "post"; label: string; name: string; path: string; w: number; h: number; hd: boolean };

import { BRANDLUME_LOGO_LIGHT_SVG } from "./brand-logo";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const T = {
  en: {
    title: "Your LinkedIn <em>kit</em>, step by step",
    intro: "Every file is sized and checked for LinkedIn. Uploading takes about five minutes. LinkedIn has no upload API for personal profiles, so you add the files yourself: we never connect to your account.",
    for: "Prepared for",
    files: "Files",
    sections: {
      banner: {
        h: "Banner", size: "1584 × 396",
        steps: ["Open your profile on a computer.", "Click the pencil icon on your banner, then <b>Upload photo</b>.", "Choose the banner file. Don't zoom or move it: it's already positioned.", "Click <b>Apply</b>, then <b>Save</b>."],
        tip: "The HD file has the same proportions at twice the size: upload it for the sharpest result on high-resolution screens.",
      },
      profile: {
        h: "Profile photo", size: "800 × 800",
        steps: ["Click your profile photo, then <b>Edit</b> (or <b>Change photo</b>).", "Upload the profile photo file. Keep it centred, no extra zoom.", "Set visibility to <b>All LinkedIn members</b> so recruiters and clients see it.", "Click <b>Save</b>."],
        tip: "Your face is already framed for LinkedIn's circle, on the same light as your banner.",
      },
      featured: {
        h: "Featured section", size: "1200 × 627",
        steps: ["On your profile, click <b>Add profile section</b> → <b>Recommended</b> → <b>Add featured</b>.", "Choose <b>Add media</b> and pick a card.", "Add a title and put your link (booking page, website) in the description.", "Repeat for each card, then drag them into the order you prefer."],
        tip: "Featured cards appear right under your About section: the first one gets the most clicks.",
      },
      post: {
        h: "Posts", size: "1080 × 1350",
        steps: ["Click <b>Start a post</b>, then the image icon.", "Choose a post image (portrait format fills the feed on mobile).", "Write a short caption that adds one idea the image doesn't say.", "Click <b>Post</b>."],
        tip: "Post one image now and keep the other for next week: consistency beats volume.",
      },
    },
    madeWith: "Made with",
    check: "Last check: open your profile on your phone. Nothing important hides behind your photo or the screen edges: every design was measured against LinkedIn's desktop and mobile layouts.",
  },
  fr: {
    title: "Votre <em>kit</em> LinkedIn, étape par étape",
    intro: "Chaque fichier est dimensionné et vérifié pour LinkedIn. L'import prend environ cinq minutes. LinkedIn n'a pas d'API d'import pour les profils personnels : vous ajoutez les fichiers vous-même, nous ne nous connectons jamais à votre compte.",
    for: "Préparé pour",
    files: "Fichiers",
    sections: {
      banner: {
        h: "Bannière", size: "1584 × 396",
        steps: ["Ouvrez votre profil sur un ordinateur.", "Cliquez sur l'icône crayon de votre bannière, puis <b>Importer une photo</b>.", "Choisissez le fichier de la bannière. Ne zoomez pas et ne la déplacez pas : elle est déjà positionnée.", "Cliquez sur <b>Appliquer</b>, puis <b>Enregistrer</b>."],
        tip: "Le fichier HD a les mêmes proportions en deux fois plus grand : importez-le pour un rendu net sur les écrans haute résolution.",
      },
      profile: {
        h: "Photo de profil", size: "800 × 800",
        steps: ["Cliquez sur votre photo de profil, puis <b>Modifier</b> (ou <b>Changer de photo</b>).", "Importez le fichier photo de profil. Gardez-le centré, sans zoom.", "Choisissez la visibilité <b>Tous les membres LinkedIn</b> pour que recruteurs et clients la voient.", "Cliquez sur <b>Enregistrer</b>."],
        tip: "Votre visage est déjà cadré pour le cercle de LinkedIn, avec la même lumière que votre bannière.",
      },
      featured: {
        h: "Section Sélection", size: "1200 × 627",
        steps: ["Sur votre profil, cliquez sur <b>Ajouter une section</b> → <b>Recommandé</b> → <b>Ajouter des éléments sélectionnés</b>.", "Choisissez <b>Ajouter un média</b> et sélectionnez une carte.", "Ajoutez un titre et votre lien (prise de rendez-vous, site) dans la description.", "Répétez pour chaque carte, puis réordonnez-les par glisser-déposer."],
        tip: "La Sélection s'affiche juste sous votre Infos : la première carte reçoit le plus de clics.",
      },
      post: {
        h: "Posts", size: "1080 × 1350",
        steps: ["Cliquez sur <b>Commencer un post</b>, puis sur l'icône image.", "Choisissez une image de post (le format portrait remplit le fil sur mobile).", "Écrivez une légende courte qui ajoute une idée que l'image ne dit pas.", "Cliquez sur <b>Publier</b>."],
        tip: "Publiez une image maintenant et gardez l'autre pour la semaine prochaine : la régularité compte plus que le volume.",
      },
    },
    madeWith: "Créé avec",
    check: "Dernière vérification : ouvrez votre profil sur votre téléphone. Rien d'important ne se cache derrière votre photo ou les bords de l'écran : chaque design a été mesuré sur les mises en page ordinateur et mobile de LinkedIn.",
  },
} as const;

export function uploadGuideHtml({ lang, name, files }: { lang: string; name: string; files: (GuideFile & { thumb: string })[] }): string {
  const t = lang === "fr" ? T.fr : T.en;
  const kinds = (["banner", "profile", "featured", "post"] as const).filter((k) => files.some((f) => f.kind === k));
  const section = (k: (typeof kinds)[number], i: number) => {
    const s = t.sections[k];
    const fs = files.filter((f) => f.kind === k);
    const wide = k === "banner" || k === "featured";
    return `<section class="sec ${k}">
      <div class="head"><span class="n">${i + 1}</span><h2>${s.h}</h2><span class="size">${s.size}</span></div>
      <div class="body">
        <ol>${s.steps.map((x) => `<li>${x}</li>`).join("")}</ol>
        <div class="thumbs ${wide ? "wide" : "narrow"}">${fs.map((f) => `<figure><img src="${f.thumb}" alt=""><figcaption>${esc(f.name)}</figcaption></figure>`).join("")}</div>
      </div>
      <p class="tip">${s.tip}</p>
    </section>`;
  };
  return `<!doctype html><html lang="${lang === "fr" ? "fr" : "en"}"><head><meta charset="utf-8"><title>${esc(name)} — LinkedIn kit</title>
<style>
@page { size: A4; margin: 15mm 17mm 14mm }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: "Inter", "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif; color: #15171c; background: #fff;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; font-size: 10.5pt; line-height: 1.5 }
.page { padding: 0 }
header { border-bottom: 1px solid #e6e7eb; padding-bottom: 7mm; margin-bottom: 7mm }
.brandrow { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6mm }
/* Logo: exact BrandLume lockup (outlined SVG), 6 mm tall; clear space ≥ circle diameter (2.9 mm). */
.logo svg { display: block; height: 6mm; width: auto }
.made { display: flex; align-items: center; gap: 2.5mm; margin-top: 8mm; padding-top: 4mm; border-top: 1px solid #eef0f3; font-size: 8pt; color: #6b7080 }
.made svg { display: block; height: 4mm; width: auto }
.kicker { font-size: 8pt; letter-spacing: .14em; text-transform: uppercase; color: #6b7080; font-weight: 600 }
h1 { font-size: 25pt; line-height: 1.1; letter-spacing: -0.03em; font-weight: 700; margin: 3mm 0 3mm }
h1 em { font-family: "Instrument Serif", Georgia, "Times New Roman", serif; font-weight: 400; font-style: italic; color: #2a5bff; letter-spacing: -0.01em }
.intro { color: #4a4f5c; max-width: 150mm }
.sec { break-inside: avoid; margin-bottom: 7mm; padding-bottom: 6mm; border-bottom: 1px solid #eef0f3 }
.sec:last-of-type { border-bottom: 0 }
.head { display: flex; align-items: baseline; gap: 3mm; margin-bottom: 3mm }
.n { width: 6.5mm; height: 6.5mm; border-radius: 50%; background: #15171c; color: #fff; font-size: 9pt; font-weight: 700; display: inline-grid; place-items: center; transform: translateY(-1px) }
h2 { font-size: 14pt; letter-spacing: -0.02em; font-weight: 700 }
.size { margin-left: auto; font-size: 8.5pt; color: #6b7080; font-variant-numeric: tabular-nums }
.body { display: grid; grid-template-columns: 1fr auto; gap: 8mm; align-items: start }
.sec.banner .body, .sec.featured .body { grid-template-columns: 1fr }
ol { padding-left: 5mm } li { margin-bottom: 1.4mm } li::marker { color: #2a5bff; font-weight: 700 }
.thumbs { display: grid; gap: 3mm } .thumbs.wide { grid-template-columns: repeat(auto-fit, minmax(50mm, 1fr)) } .thumbs.narrow { grid-template-columns: repeat(var(--cols, 1), 44mm); justify-content: end }
.sec.post .thumbs { --cols: 2 }
.sec.banner .thumbs { grid-template-columns: 1fr }
figure img { display: block; width: 100%; border-radius: 2mm; box-shadow: 0 0 0 1px #e6e7eb }
figcaption { font-size: 6.5pt; color: #6b7080; margin-top: 1.2mm; font-family: ui-monospace, Menlo, monospace; overflow-wrap: anywhere }
.tip { margin-top: 3mm; font-size: 9pt; color: #4a4f5c; background: #f5f6f8; border-radius: 2mm; padding: 2.5mm 3.5mm }
.check { margin-top: 2mm; font-size: 9.5pt; color: #15171c; border-left: 2px solid #2a5bff; padding-left: 4mm }
</style></head><body><div class="page">
<header><div class="brandrow"><span class="logo">${BRANDLUME_LOGO_LIGHT_SVG}</span><p class="kicker">${t.for} ${esc(name)}</p></div><h1>${t.title}</h1><p class="intro">${t.intro}</p></header>
${kinds.map(section).join("\n")}
<p class="check">${t.check}</p>
<p class="made">${t.madeWith} ${BRANDLUME_LOGO_LIGHT_SVG}</p>
</div></body></html>`;
}
