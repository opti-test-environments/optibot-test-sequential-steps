/**
 * User repository with generic CRUD operations and query building.
 */

import type { UserProfile, UserRole, UserStatus } from "../models/user.js";
import type { SortCriterion } from "../types/sorting.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";
import { compareValues } from "../types/sorting.js";

/** User query filters */
export interface UserQueryFilters {
  readonly role?: UserRole;
  readonly status?: UserStatus;
  readonly emailContains?: string;
  readonly displayNameContains?: string;
  readonly createdAfter?: Date;
  readonly createdBefore?: Date;
  readonly ids?: readonly string[];
}

/** User update payload */
export interface UserUpdatePayload {
  readonly email?: string;
  readonly displayName?: string;
  readonly role?: UserRole;
  readonly status?: UserStatus;
  readonly metadata?: Record<string, unknown>;
}

export class UserRepository {
  private readonly store: Map<string, UserProfile>;
  private nextSequence: number;

  constructor() {
    this.store = new Map();
    this.nextSequence = 1;
  }

  public async findById(id: string): Promise<UserProfile | null> {
    const user: UserProfile | undefined = this.store.get(id);
    return user ?? null;
  }

  public async findByEmail(email: string): Promise<UserProfile | null> {
    for (const user of this.store.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return null;
  }

  public async findMany(
    filters: UserQueryFilters,
    sort: readonly SortCriterion<UserProfile>[],
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<UserProfile>> {
    let results: UserProfile[] = [...this.store.values()];
    results = this.applyFilters(results, filters);
    results = this.applySorting(results, sort);
    const meta = computeOffsetMetadata(results.length, page, pageSize);
    const items: UserProfile[] = results.slice(meta.startIndex, meta.endIndex);
    return {
      items,
      page,
      pageSize,
      totalItems: results.length,
      totalPages: meta.totalPages,
      hasNextPage: meta.hasNext,
      hasPreviousPage: meta.hasPrevious,
    };
  }

  public async create(profile: UserProfile): Promise<UserProfile> {
    if (this.store.has(profile.id)) {
      throw new Error(`User with id ${profile.id} already exists`);
    }
    const existing: UserProfile | null = await this.findByEmail(profile.email);
    if (existing) {
      throw new Error(`User with email ${profile.email} already exists`);
    }
    this.store.set(profile.id, profile);
    this.nextSequence++;
    return profile;
  }

  public async update(id: string, payload: UserUpdatePayload): Promise<UserProfile> {
    const existing: UserProfile | undefined = this.store.get(id);
    if (!existing) {
      throw new Error(`User with id ${id} not found`);
    }
    const updated: UserProfile = {
      ...existing,
      email: payload.email ?? existing.email,
      displayName: payload.displayName ?? existing.displayName,
      role: payload.role ?? existing.role,
      status: payload.status ?? existing.status,
      metadata: payload.metadata ?? existing.metadata,
      updatedAt: new Date(),
    };
    this.store.set(id, updated);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  public async count(filters?: UserQueryFilters): Promise<number> {
    if (!filters) return this.store.size;
    const results: UserProfile[] = this.applyFilters([...this.store.values()], filters);
    return results.length;
  }

  public async exists(id: string): Promise<boolean> {
    return this.store.has(id);
  }

  public async findByIds(ids: readonly string[]): Promise<Map<string, UserProfile>> {
    const result: Map<string, UserProfile> = new Map();
    for (const id of ids) {
      const user: UserProfile | undefined = this.store.get(id);
      if (user) {
        result.set(id, user);
      }
    }
    return result;
  }

  private applyFilters(users: UserProfile[], filters: UserQueryFilters): UserProfile[] {
    return users.filter((user: UserProfile): boolean => {
      if (filters.role && user.role !== filters.role) return false;
      if (filters.status && user.status !== filters.status) return false;
      if (filters.emailContains && !user.email.toLowerCase().includes(filters.emailContains.toLowerCase())) return false;
      if (filters.displayNameContains && !user.displayName.toLowerCase().includes(filters.displayNameContains.toLowerCase())) return false;
      if (filters.createdAfter && user.createdAt < filters.createdAfter) return false;
      if (filters.createdBefore && user.createdAt > filters.createdBefore) return false;
      if (filters.ids && !filters.ids.includes(user.id)) return false;
      return true;
    });
  }

  private applySorting(users: UserProfile[], sort: readonly SortCriterion<UserProfile>[]): UserProfile[] {
    if (sort.length === 0) return users;
    return [...users].sort((a: UserProfile, b: UserProfile): number => {
      for (const criterion of sort) {
        const aVal: unknown = a[criterion.field as keyof UserProfile];
        const bVal: unknown = b[criterion.field as keyof UserProfile];
        const result: number = compareValues(aVal, bVal, criterion.direction, criterion.nulls);
        if (result !== 0) return result;
      }
      return 0;
    });
  }
}
