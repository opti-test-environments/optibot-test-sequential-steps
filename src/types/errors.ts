/**
 * Error type hierarchy with discriminated unions and template literal types.
 */

/** Error severity levels */
export type ErrorSeverity = "low" | "medium" | "high" | "critical";

/** Error categories */
export type ErrorCategory =
  | "validation"
  | "authentication"
  | "authorization"
  | "not_found"
  | "conflict"
  | "rate_limit"
  | "timeout"
  | "internal"
  | "external"
  | "network";

/** HTTP status code mapping for error categories */
export type ErrorStatusCodeMap = {
  readonly validation: 400;
  readonly authentication: 401;
  readonly authorization: 403;
  readonly not_found: 404;
  readonly conflict: 409;
  readonly rate_limit: 429;
  readonly timeout: 408;
  readonly internal: 500;
  readonly external: 502;
  readonly network: 503;
};

/** Get status code from category */
export type StatusCodeFor<C extends ErrorCategory> = ErrorStatusCodeMap[C];

/** Error code pattern: CATEGORY.SUBCATEGORY.DETAIL */
export type ErrorCode<C extends string = string, S extends string = string, D extends string = string> = `${C}.${S}.${D}`;

/** Base error details */
export interface BaseErrorDetails {
  readonly code: string;
  readonly message: string;
  readonly severity: ErrorSeverity;
  readonly category: ErrorCategory;
  readonly timestamp: Date;
  readonly requestId?: string;
  readonly stack?: string;
}

/** Validation error with field-level details */
export interface ValidationErrorDetails extends BaseErrorDetails {
  readonly category: "validation";
  readonly fieldErrors: readonly FieldValidationError[];
}

/** Single field validation error */
export interface FieldValidationError {
  readonly field: string;
  readonly message: string;
  readonly constraint: string;
  readonly received: unknown;
  readonly expected?: string;
}

/** Authentication error */
export interface AuthenticationErrorDetails extends BaseErrorDetails {
  readonly category: "authentication";
  readonly authType: "bearer" | "basic" | "api_key" | "oauth";
  readonly reason: "expired" | "invalid" | "missing" | "revoked";
}

/** Authorization error */
export interface AuthorizationErrorDetails extends BaseErrorDetails {
  readonly category: "authorization";
  readonly requiredPermissions: readonly string[];
  readonly actualPermissions: readonly string[];
  readonly resource: string;
  readonly action: string;
}

/** Not found error */
export interface NotFoundErrorDetails extends BaseErrorDetails {
  readonly category: "not_found";
  readonly resourceType: string;
  readonly resourceId: string;
  readonly searchCriteria?: Record<string, unknown>;
}

/** Conflict error */
export interface ConflictErrorDetails extends BaseErrorDetails {
  readonly category: "conflict";
  readonly conflictingField: string;
  readonly existingValue: unknown;
  readonly attemptedValue: unknown;
}

/** Rate limit error */
export interface RateLimitErrorDetails extends BaseErrorDetails {
  readonly category: "rate_limit";
  readonly limit: number;
  readonly remaining: number;
  readonly resetAt: Date;
  readonly retryAfter: number;
}

/** Timeout error */
export interface TimeoutErrorDetails extends BaseErrorDetails {
  readonly category: "timeout";
  readonly timeoutMs: number;
  readonly operation: string;
}

/** Internal server error */
export interface InternalErrorDetails extends BaseErrorDetails {
  readonly category: "internal";
  readonly component: string;
  readonly originalError?: string;
}

/** External service error */
export interface ExternalServiceErrorDetails extends BaseErrorDetails {
  readonly category: "external";
  readonly service: string;
  readonly endpoint: string;
  readonly statusCode?: number;
  readonly responseBody?: string;
}

/** Network error */
export interface NetworkErrorDetails extends BaseErrorDetails {
  readonly category: "network";
  readonly host: string;
  readonly port: number;
  readonly protocol: string;
  readonly errorCode: string;
}

/** Discriminated union of all error types */
export type AppErrorDetails =
  | ValidationErrorDetails
  | AuthenticationErrorDetails
  | AuthorizationErrorDetails
  | NotFoundErrorDetails
  | ConflictErrorDetails
  | RateLimitErrorDetails
  | TimeoutErrorDetails
  | InternalErrorDetails
  | ExternalServiceErrorDetails
  | NetworkErrorDetails;

/** Extract error details for a given category */
export type ErrorDetailsFor<C extends ErrorCategory> = Extract<AppErrorDetails, { readonly category: C }>;

/** Error response shape for API */
export interface ErrorResponse {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly category: ErrorCategory;
    readonly details?: Record<string, unknown>;
    readonly fieldErrors?: readonly FieldValidationError[];
  };
  readonly statusCode: number;
  readonly requestId: string;
  readonly timestamp: string;
}

/** Result type that can hold either success or error */
export type Result<T, E extends AppErrorDetails = AppErrorDetails> =
  | { readonly ok: true; readonly value: T; readonly error?: never }
  | { readonly ok: false; readonly value?: never; readonly error: E };

/** Async result type */
export type AsyncResult<T, E extends AppErrorDetails = AppErrorDetails> = Promise<Result<T, E>>;

/** Create a success result */
export function success<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/** Create a failure result */
export function failure<E extends AppErrorDetails>(error: E): Result<never, E> {
  return { ok: false, error };
}

/** Check if a result is successful */
export function isSuccess<T, E extends AppErrorDetails>(result: Result<T, E>): result is { readonly ok: true; readonly value: T } {
  return result.ok;
}

/** Check if a result is a failure */
export function isFailure<T, E extends AppErrorDetails>(result: Result<T, E>): result is { readonly ok: false; readonly error: E } {
  return !result.ok;
}

/** Map over a success value */
export function mapResult<T, U, E extends AppErrorDetails>(
  result: Result<T, E>,
  fn: (value: T) => U
): Result<U, E> {
  if (result.ok) {
    return success(fn(result.value));
  }
  return result as Result<never, E>;
}
