export { Renderer, type RenderResult, type RendererOptions } from "./renderer";
export { specHash, canonicalJson, getTemplatesFingerprint, RENDERER_VERSION } from "./hash";
export { measureLayout, type LayoutReport, type QaBox } from "./layout";
export { reviewLayout, safeZoneCriterion, requiredElementsCriterion, headlineScaleCriterion, SAFE_ZONE_TOLERANCE_PX, type ArtDirectorReview, type Criterion, type SafeZoneIssue } from "./art-director";
export { lightContrastCriterion, lightPhotoZoneCriterion, LIGHT_CONTRAST_MIN, PHOTO_ZONE_MAX_OF_PEAK } from "./art-director";
export { measureLight, type LightStats, type RegionLight, type ZoneLight } from "./light";
