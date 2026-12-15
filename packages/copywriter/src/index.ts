export { writeCopy, CopyRuleError, COPY_MODEL, type WriteCopyOptions } from "./copywriter";
export { validateCopy, LIMITS, CLICHES } from "./rules";
export { CopyRequest, Profile, ModelCopy, toHeadlineParts, type Copy } from "./schema";

import { APIError, AuthenticationError, CredentialsError, RateLimitError } from "@anthropic-ai/sdk";
/** SDK error classes, so callers can map failures without depending on the SDK themselves. */
export const ApiErrors = {
  APIError,
  AuthenticationError,
  /** No API key / auth configured at all. */
  CredentialsError,
  RateLimitError,
};

