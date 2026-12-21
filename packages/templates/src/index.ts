export * from "./spec";
export * from "./canvas";
export * from "./linkedin";
export * from "./i18n";
export * from "./typography";
export { Banner } from "./Banner";
export { BannerTemplate, BannerMidnightGlow, layoutGeometry, personBox, type Geometry } from "./BannerTemplate";
export { cutoutSrc, cutoutCanvas, photoLightOptions, matchLightingGains, MatchLightFilter, Person, personLoadKeys } from "./photo";
export { bannerContent, rawContent, isDecorOn, isLogoImage, type BannerContent } from "./content";
export * from "../styles";
export { themes, getTheme, PRESET_OPTIONS, type PresetOptions, type PresetPalette } from "./themes";
export type { Theme } from "./themes/types";

export { resolveTheme } from "./Banner";
export { generateTheme, generateColors, contrastRatio, luminanceOf, FONT_STACKS, type BrandPalette, type FontPair } from "./themes/generator";
export { placeholderLogoSvg, placeholderAvatarSvg, svgDataUri } from "./placeholders";
export {
  resolveLighting, lightingViolations, shiftLighting, newLightSeed, streakXAt, rng, adjustLighting, rangePos,
  type LightKnobs,
  type Lighting, type LightingRanges, type LightingContext, type Range as LightRange,
} from "./lighting/engine";
export { lightColors } from "./lighting/Background";
export { testSpecs, brokenTestSpecs, i18nTestSpecs } from "./test-specs";
export { showcaseSamples, teamSamples, localizedSample, sampleImage, type ShowcaseSample, type SampleLang } from "./showcase";
export {
  ARTBOARDS, ProfilePhotoArt, FeaturedCardArt, PostArt, ArtLight, Scaled, useBrandLook, parseAccent, stripAccent, profileFaceBox,
  PROFILE_EYES, PROFILE_HEAD_TOP, PROFILE_FRAME_Y,
  type ProfileArt, type FeaturedContent, type FeaturedKind, type PostContent, type PostKind,
} from "./artboards";
export { matrixProfiles, styleMatrix, MATRIX_BRAND, type MatrixJob, type MatrixProfile } from "./style-matrix";
