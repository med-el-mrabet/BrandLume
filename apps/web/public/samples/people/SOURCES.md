# Sample people: photo sources

The showcase profiles (`packages/templates/src/showcase.ts`) are **fictional**: invented names, roles
and companies. The faces are free stock portraits under the [Pexels licence](https://www.pexels.com/license/)
(free for commercial use, no attribution required). The people in them are models: they are not the
profiles shown and do not endorse Banner Studio. The site says "fictional sample profiles" wherever
they appear.

Each file here is a cutout made by `services/vision` (background removed, aligned to the photo
rules, 1024×1280 transparent WebP). The original photos are not stored in the repo.

| File | Fictional profile | Pexels photo |
|---|---|---|
| alex.webp | Alex Laurent | https://www.pexels.com/photo/6481907/ |
| sam.webp | Sam Okafor | https://www.pexels.com/photo/15946547/ |
| camille.webp | Camille Roy | https://www.pexels.com/photo/4342352/ |
| theo.webp | Theo Martin | https://www.pexels.com/photo/20850363/ |
| nour.webp | Nour El Amrani | https://www.pexels.com/photo/8155035/ |
| jordan.webp | Jordan Meyer | https://www.pexels.com/photo/7648253/ |
| karim.webp | Karim Benali | https://www.pexels.com/photo/14391921/ |
| amara.webp | Amara Diallo | https://www.pexels.com/photo/32303054/ |
| maria.webp | Maria Castelo | https://www.pexels.com/photo/16846824/ |
| kai.webp | Kai Chen | https://www.pexels.com/photo/17049766/ |
| ines.webp | Ines Garcia | https://www.pexels.com/photo/28559864/ |
| elena.webp | Elena Volkova | https://www.pexels.com/photo/11066902/ |
| mina.webp | Mina Lee | https://www.pexels.com/photo/29995646/ |
| nils.webp | Nils Andersen | https://www.pexels.com/photo/6273841/ |
| garnier.webp | Inès Garnier | https://www.pexels.com/photo/36769030/ |

For a public launch with paid media, consider swapping in model-released photos (same file names,
then bump `PEOPLE_V` in showcase.ts and run `pnpm samples`).
