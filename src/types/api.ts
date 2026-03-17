/**
 * API request/response type definitions with mapped and conditional types.
 */

/** HTTP methods as a union */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS" | "HEAD";

/** API version string pattern */
export type ApiVersion = `v${number}`;

/** Content type headers */
export type ContentType = "application/json" | "application/xml" | "multipart/form-data" | "text/plain";

/** Request context carrying authentication and metadata */
export interface RequestContext<TUser = unknown> {
  readonly requestId: string;
  readonly timestamp: Date;
  readonly ip: string;
  readonly userAgent: string;
  readonly correlationId: string;
  readonly user: TUser | null;
  readonly permissions: readonly string[];
  readonly headers: Readonly<Record<string, string>>;
}

/** Generic API request wrapper */
export interface ApiRequest<TBody = unknown, TParams = Record<string, string>, TQuery = Record<string, string>> {
  readonly method: HttpMethod;
  readonly path: string;
  readonly body: TBody;
  readonly params: TParams;
  readonly query: TQuery;
  readonly context: RequestContext;
}

/** API response status categories */
export type ResponseStatus = "success" | "error" | "partial";

/** Generic API response wrapper */
export interface ApiResponse<TData = unknown> {
  readonly status: ResponseStatus;
  readonly statusCode: number;
  readonly data: TData | null;
  readonly message: string;
  readonly errors: readonly ApiError[];
  readonly metadata: ResponseMetadata;
}

/** Structured API error */
export interface ApiError {
  readonly code: string;
  readonly message: string;
  readonly field?: string;
  readonly details?: Record<string, unknown>;
}

/** Response metadata for tracing and pagination */
export interface ResponseMetadata {
  readonly requestId: string;
  readonly timestamp: string;
  readonly duration: number;
  readonly pagination?: PaginationMeta;
}

/** Pagination metadata */
export interface PaginationMeta {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNext: boolean;
  readonly hasPrevious: boolean;
}

/** Route definition with type-safe params */
export interface RouteDefinition<TBody = unknown, TResponse = unknown> {
  readonly method: HttpMethod;
  readonly path: string;
  readonly version: ApiVersion;
  readonly description: string;
  readonly requiresAuth: boolean;
  readonly requiredPermissions: readonly string[];
  readonly rateLimit?: RateLimitConfig;
  readonly _bodyType?: TBody;
  readonly _responseType?: TResponse;
}

/** Rate limit configuration for routes */
export interface RateLimitConfig {
  readonly windowMs: number;
  readonly maxRequests: number;
  readonly keyGenerator?: (ctx: RequestContext) => string;
}

/** Extract the body type from a route definition */
export type ExtractBody<T> = T extends RouteDefinition<infer B, unknown> ? B : never;

/** Extract the response type from a route definition */
export type ExtractResponse<T> = T extends RouteDefinition<unknown, infer R> ? R : never;

/** Make all properties of a type optional and nullable */
export type DeepPartialNullable<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartialNullable<T[P]> | null : T[P] | null;
};

/** Pick only required properties from a type */
export type RequiredKeys<T> = {
  [K in keyof T]-?: object extends Pick<T, K> ? never : K;
}[keyof T];

/** Pick only optional properties from a type */
export type OptionalKeys<T> = {
  [K in keyof T]-?: object extends Pick<T, K> ? K : never;
}[keyof T];

/** Convert union to intersection */
export type UnionToIntersection<U> = (U extends unknown ? (k: U) => void : never) extends (k: infer I) => void ? I : never;

/** Helper to create typed API handlers */
export type ApiHandler<TReq extends ApiRequest = ApiRequest, TRes = unknown> = (
  request: TReq
) => Promise<ApiResponse<TRes>>;

/** Batch request for multiple operations */
export interface BatchRequest<T = unknown> {
  readonly operations: ReadonlyArray<{
    readonly id: string;
    readonly method: HttpMethod;
    readonly path: string;
    readonly body?: T;
  }>;
  readonly sequential: boolean;
  readonly stopOnError: boolean;
}

/** Batch response collecting results */
export interface BatchResponse<T = unknown> {
  readonly results: ReadonlyArray<{
    readonly id: string;
    readonly status: number;
    readonly data: T | null;
    readonly error: ApiError | null;
  }>;
  readonly totalDuration: number;
  readonly successCount: number;
  readonly failureCount: number;
}
