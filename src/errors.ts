// Excerpt from the private Mirai codebase. Only the import path and links to private docs were changed. See the README.
// Domain errors and their codes. Services throw these; withHandler()
// turns them into envelopes, and the chat stream turns them into `error` events.
// Browser-safe: the client reads ErrorCode from stream events.
import { z } from "zod";

export const ErrorCode = z.enum([
  "VALIDATION_FAILED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "QUOTA_EXCEEDED",
  "CAP_REACHED",
  "PROVIDER_UNAVAILABLE",
  "FEATURE_DISABLED",
  "INTERNAL",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  QUOTA_EXCEEDED: 429,
  CAP_REACHED: 503,
  PROVIDER_UNAVAILABLE: 503,
  FEATURE_DISABLED: 503,
  INTERNAL: 500,
} as const satisfies Record<ErrorCode, number>;

/** Codes the visitor can usefully retry (the same turn may succeed a moment later). */
const RETRYABLE: ReadonlySet<ErrorCode> = new Set([
  "RATE_LIMITED",
  "PROVIDER_UNAVAILABLE",
  "INTERNAL",
]);

export class DomainError extends Error {
  override readonly name: string = "DomainError";
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.status = ERROR_STATUS[code];
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.code);
  }
}

export class ValidationError extends DomainError {
  constructor(message = "The request is not valid.", details?: unknown) {
    super("VALIDATION_FAILED", message, details);
  }
}
export class ForbiddenError extends DomainError {
  constructor(message = "Not allowed.") {
    super("FORBIDDEN", message);
  }
}
export class NotFoundError extends DomainError {
  constructor(message = "Not found.") {
    super("NOT_FOUND", message);
  }
}
export class ConflictError extends DomainError {
  constructor(message = "Already exists.") {
    super("CONFLICT", message);
  }
}
export class ProviderUnavailableError extends DomainError {
  constructor(message = "She can't answer right now.") {
    super("PROVIDER_UNAVAILABLE", message);
  }
}
export class FeatureDisabledError extends DomainError {
  constructor(message = "She's resting. Back soon.") {
    super("FEATURE_DISABLED", message);
  }
}
export class InternalError extends DomainError {
  constructor(message = "Something went wrong.") {
    super("INTERNAL", message);
  }
}

/** Normalizes anything thrown into a DomainError. Unknown errors become INTERNAL. */
export function toDomainError(error: unknown): DomainError {
  if (error instanceof DomainError) return error;
  if (error instanceof z.ZodError) {
    return new ValidationError(
      "The request is not valid.",
      error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
    );
  }
  return new InternalError();
}
