// Browser-safe exports (no Redis/Node APIs).
export * from "./brand";
export * from "./csv";
export { buildCandidates, pickBest, MAX_CANDIDATES, KEEP_VARIANTS, type Candidate, type EmployeeInfo } from "./variants";
export type { KitVariant } from "./worker";
