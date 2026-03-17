/**
 * Response envelope types with conditional types and template literal types.
 */

import type { PaginationMeta } from "./api.js";

/** Response format version */
export type ResponseFormatVersion = `v${number}.${number}`;

/** Success response wrapper */
export interface SuccessResponse<T> {
  readonly success: true;
  readonly data: T;
  readonly metadata: ResponseMeta;
}

/** Error response wrapper */
export interface ErrorResponseWrapper {
  readonly success: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: Record<string, unknown>;
  };
  readonly metadata: ResponseMeta;
}

/** Response metadata */
export interface ResponseMeta {
  readonly requestId: string;
  readonly timestamp: string;
  readonly version: ResponseFormatVersion;
  readonly processingTime: number;
}

/** Unified response type */
export type ApiResponseEnvelope<T> = SuccessResponse<T> | ErrorResponseWrapper;

/** List response with pagination */
export interface ListResponse<T> {
  readonly success: true;
  readonly data: readonly T[];
  readonly pagination: PaginationMeta;
  readonly metadata: ResponseMeta;
}

/** Created response with location */
export interface CreatedResponse<T> {
  readonly success: true;
  readonly data: T;
  readonly location: string;
  readonly metadata: ResponseMeta;
}

/** Deleted response */
export interface DeletedResponse {
  readonly success: true;
  readonly deletedId: string;
  readonly deletedAt: string;
  readonly metadata: ResponseMeta;
}

/** Batch operation result */
export interface BatchOperationResult<T> {
  readonly id: string;
  readonly success: boolean;
  readonly data?: T;
  readonly error?: {
    readonly code: string;
    readonly message: string;
  };
}

/** Batch response */
export interface BatchResponse<T> {
  readonly success: true;
  readonly results: readonly BatchOperationResult<T>[];
  readonly summary: {
    readonly total: number;
    readonly succeeded: number;
    readonly failed: number;
  };
  readonly metadata: ResponseMeta;
}

/** Streaming response chunk */
export interface StreamChunk<T> {
  readonly chunkIndex: number;
  readonly data: T;
  readonly isLast: boolean;
  readonly totalChunks?: number;
}

/** Health check response */
export interface HealthCheckResponse {
  readonly status: "healthy" | "degraded" | "unhealthy";
  readonly version: string;
  readonly uptime: number;
  readonly checks: readonly ComponentHealth[];
  readonly metadata: ResponseMeta;
}

/** Component health status */
export interface ComponentHealth {
  readonly component: string;
  readonly status: "pass" | "warn" | "fail";
  readonly responseTime: number;
  readonly message?: string;
  readonly details?: Record<string, unknown>;
}

/** Extract the data type from a response */
export type ExtractData<T> = T extends SuccessResponse<infer D> ? D : T extends ListResponse<infer D> ? D : never;

/** Response builder helpers */
export function createSuccessResponse<T>(data: T, requestId: string, processingTime: number): SuccessResponse<T> {
  return {
    success: true,
    data,
    metadata: {
      requestId,
      timestamp: new Date().toISOString(),
      version: "v1.0",
      processingTime,
    },
  };
}

export function createErrorResponse(code: string, message: string, requestId: string, processingTime: number): ErrorResponseWrapper {
  return {
    success: false,
    error: { code, message },
    metadata: {
      requestId,
      timestamp: new Date().toISOString(),
      version: "v1.0",
      processingTime,
    },
  };
}

export function createListResponse<T>(
  data: readonly T[],
  pagination: PaginationMeta,
  requestId: string,
  processingTime: number
): ListResponse<T> {
  return {
    success: true,
    data,
    pagination,
    metadata: {
      requestId,
      timestamp: new Date().toISOString(),
      version: "v1.0",
      processingTime,
    },
  };
}

export function createBatchResponse<T>(
  results: readonly BatchOperationResult<T>[],
  requestId: string,
  processingTime: number
): BatchResponse<T> {
  const succeeded: number = results.filter((r) => r.success).length;
  const failed: number = results.length - succeeded;
  return {
    success: true,
    results,
    summary: { total: results.length, succeeded, failed },
    metadata: {
      requestId,
      timestamp: new Date().toISOString(),
      version: "v1.0",
      processingTime,
    },
  };
}

/** Transform response data while preserving envelope */
export function mapResponseData<T, U>(
  response: SuccessResponse<T>,
  transform: (data: T) => U
): SuccessResponse<U> {
  return {
    success: true,
    data: transform(response.data),
    metadata: response.metadata,
  };
}

/** Check if response is successful */
export function isSuccessResponse<T>(
  response: ApiResponseEnvelope<T>
): response is SuccessResponse<T> {
  return response.success;
}

/** Check if response is an error */
export function isErrorResponse<T>(
  response: ApiResponseEnvelope<T>
): response is ErrorResponseWrapper {
  return !response.success;
}
