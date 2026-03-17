/**
 * Pagination type definitions with cursor-based and offset-based strategies.
 */

/** Pagination strategy discriminated union */
export type PaginationStrategy =
  | { readonly type: "offset"; readonly page: number; readonly pageSize: number }
  | { readonly type: "cursor"; readonly cursor: string | null; readonly limit: number; readonly direction: "forward" | "backward" }
  | { readonly type: "keyset"; readonly lastId: string | null; readonly limit: number; readonly sortField: string; readonly sortDirection: "asc" | "desc" };

/** Paginated result for offset-based pagination */
export interface OffsetPaginatedResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly hasNextPage: boolean;
  readonly hasPreviousPage: boolean;
}

/** Paginated result for cursor-based pagination */
export interface CursorPaginatedResult<T> {
  readonly items: readonly T[];
  readonly pageInfo: {
    readonly startCursor: string | null;
    readonly endCursor: string | null;
    readonly hasNextPage: boolean;
    readonly hasPreviousPage: boolean;
  };
  readonly totalCount: number;
}

/** Paginated result for keyset pagination */
export interface KeysetPaginatedResult<T> {
  readonly items: readonly T[];
  readonly lastId: string | null;
  readonly hasMore: boolean;
  readonly fetchedCount: number;
}

/** Generic paginated result based on strategy */
export type PaginatedResult<T, S extends PaginationStrategy = PaginationStrategy> =
  S extends { readonly type: "offset" } ? OffsetPaginatedResult<T> :
  S extends { readonly type: "cursor" } ? CursorPaginatedResult<T> :
  S extends { readonly type: "keyset" } ? KeysetPaginatedResult<T> :
  never;

/** Page request with defaults */
export interface PageRequest {
  readonly page: number;
  readonly pageSize: number;
  readonly maxPageSize: number;
}

/** Cursor encoding/decoding utilities types */
export interface CursorCodec<T> {
  encode(data: T): string;
  decode(cursor: string): T;
}

/** Cursor data for complex cursors */
export interface CursorData {
  readonly id: string;
  readonly sortValue: string | number | Date;
  readonly sortField: string;
  readonly direction: "asc" | "desc";
}

/** Pagination metadata for response headers */
export interface PaginationHeaders {
  readonly "X-Total-Count": string;
  readonly "X-Page-Size": string;
  readonly "X-Current-Page"?: string;
  readonly "X-Total-Pages"?: string;
  readonly "Link"?: string;
}

/** Link header relation types */
export type LinkRelation = "first" | "last" | "next" | "prev" | "self";

/** Link header entry */
export interface LinkHeaderEntry {
  readonly url: string;
  readonly rel: LinkRelation;
}

/** Helper to compute pagination metadata from offset strategy */
export function computeOffsetMetadata(
  totalItems: number,
  page: number,
  pageSize: number
): { totalPages: number; hasNext: boolean; hasPrevious: boolean; startIndex: number; endIndex: number } {
  const totalPages: number = Math.max(1, Math.ceil(totalItems / pageSize));
  const hasNext: boolean = page < totalPages;
  const hasPrevious: boolean = page > 1;
  const startIndex: number = (page - 1) * pageSize;
  const endIndex: number = Math.min(startIndex + pageSize, totalItems);
  return { totalPages, hasNext, hasPrevious, startIndex, endIndex };
}

/** Build link headers for pagination navigation */
export function buildLinkHeaders(
  baseUrl: string,
  page: number,
  totalPages: number,
  pageSize: number
): LinkHeaderEntry[] {
  const links: LinkHeaderEntry[] = [];
  links.push({ url: `${baseUrl}?page=1&pageSize=${pageSize}`, rel: "first" });
  links.push({ url: `${baseUrl}?page=${totalPages}&pageSize=${pageSize}`, rel: "last" });
  links.push({ url: `${baseUrl}?page=${page}&pageSize=${pageSize}`, rel: "self" });
  if (page < totalPages) {
    links.push({ url: `${baseUrl}?page=${page + 1}&pageSize=${pageSize}`, rel: "next" });
  }
  if (page > 1) {
    links.push({ url: `${baseUrl}?page=${page - 1}&pageSize=${pageSize}`, rel: "prev" });
  }
  return links;
}

/** Encode cursor data to base64 string */
export function encodeCursor(data: CursorData): string {
  const json: string = JSON.stringify({
    i: data.id,
    v: data.sortValue instanceof Date ? data.sortValue.toISOString() : data.sortValue,
    f: data.sortField,
    d: data.direction,
  });
  return Buffer.from(json).toString("base64url");
}

/** Decode cursor from base64 string */
export function decodeCursor(cursor: string): CursorData {
  const json: string = Buffer.from(cursor, "base64url").toString("utf-8");
  const parsed: { i: string; v: string | number; f: string; d: "asc" | "desc" } = JSON.parse(json) as {
    i: string;
    v: string | number;
    f: string;
    d: "asc" | "desc";
  };
  return {
    id: parsed.i,
    sortValue: parsed.v,
    sortField: parsed.f,
    direction: parsed.d,
  };
}

/** Clamp page size within valid bounds */
export function clampPageSize(requested: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(requested)));
}

/** Calculate skip/take from page request */
export function pageToSkipTake(request: PageRequest): { skip: number; take: number } {
  const clamped: number = clampPageSize(request.pageSize, 1, request.maxPageSize);
  return { skip: (request.page - 1) * clamped, take: clamped };
}
