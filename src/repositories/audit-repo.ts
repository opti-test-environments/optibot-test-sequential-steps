/**
 * Audit repository with full-text search, compliance reporting, and retention.
 */

import type { AuditEntryData, AuditAction, AuditSeverity, AuditQueryOptions, FieldChange } from "../models/audit.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";

/** Extended audit search options */
export interface AuditSearchOptions extends AuditQueryOptions {
  readonly textSearch?: string;
  readonly severities?: readonly AuditSeverity[];
  readonly actions?: readonly AuditAction[];
  readonly hasChanges?: boolean;
  readonly changedFields?: readonly string[];
  readonly minDuration?: number;
  readonly maxDuration?: number;
}

/** Compliance report */
export interface ComplianceReport {
  readonly period: { readonly from: Date; readonly to: Date };
  readonly totalEntries: number;
  readonly byAction: Record<AuditAction, number>;
  readonly bySeverity: Record<AuditSeverity, number>;
  readonly topActors: readonly { readonly actorId: string; readonly actionCount: number }[];
  readonly topEntities: readonly { readonly entityType: string; readonly entityId: string; readonly actionCount: number }[];
  readonly criticalEvents: readonly AuditEntryData[];
  readonly averageDuration: number;
}

/** Retention policy */
export interface RetentionPolicy {
  readonly maxAge: number;
  readonly maxEntries: number;
  readonly archiveBefore: Date;
  readonly excludeSeverities: readonly AuditSeverity[];
}

export class AuditRepository {
  private readonly store: Map<string, AuditEntryData>;
  private readonly entityIndex: Map<string, Set<string>>;
  private readonly actorIndex: Map<string, Set<string>>;

  constructor() {
    this.store = new Map();
    this.entityIndex = new Map();
    this.actorIndex = new Map();
  }

  public async save(entry: AuditEntryData): Promise<AuditEntryData> {
    this.store.set(entry.id, entry);
    const entityKey: string = `${entry.entityType}:${entry.entityId}`;
    if (!this.entityIndex.has(entityKey)) {
      this.entityIndex.set(entityKey, new Set());
    }
    this.entityIndex.get(entityKey)!.add(entry.id);
    if (!this.actorIndex.has(entry.actorId)) {
      this.actorIndex.set(entry.actorId, new Set());
    }
    this.actorIndex.get(entry.actorId)!.add(entry.id);
    return entry;
  }

  public async findById(id: string): Promise<AuditEntryData | null> {
    return this.store.get(id) ?? null;
  }

  public async search(
    options: AuditSearchOptions,
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<AuditEntryData>> {
    const results: AuditEntryData[] = this.applySearchFilters([...this.store.values()], options);
    results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    const meta = computeOffsetMetadata(results.length, page, pageSize);
    return {
      items: results.slice(meta.startIndex, meta.endIndex),
      page,
      pageSize,
      totalItems: results.length,
      totalPages: meta.totalPages,
      hasNextPage: meta.hasNext,
      hasPreviousPage: meta.hasPrevious,
    };
  }

  public async findByEntity(entityType: string, entityId: string): Promise<AuditEntryData[]> {
    const key: string = `${entityType}:${entityId}`;
    const ids: Set<string> | undefined = this.entityIndex.get(key);
    if (!ids) return [];
    const results: AuditEntryData[] = [];
    for (const id of ids) {
      const entry: AuditEntryData | undefined = this.store.get(id);
      if (entry) results.push(entry);
    }
    return results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  public async findByActor(actorId: string): Promise<AuditEntryData[]> {
    const ids: Set<string> | undefined = this.actorIndex.get(actorId);
    if (!ids) return [];
    const results: AuditEntryData[] = [];
    for (const id of ids) {
      const entry: AuditEntryData | undefined = this.store.get(id);
      if (entry) results.push(entry);
    }
    return results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  public async generateComplianceReport(from: Date, to: Date): Promise<ComplianceReport> {
    const inRange: AuditEntryData[] = [...this.store.values()].filter(
      (e) => e.timestamp >= from && e.timestamp <= to
    );
    const byAction: Record<string, number> = {} as Record<AuditAction, number>;
    const bySeverity: Record<string, number> = {} as Record<AuditSeverity, number>;
    const actorCounts: Map<string, number> = new Map();
    const entityCounts: Map<string, number> = new Map();
    const criticalEvents: AuditEntryData[] = [];
    let durationSum: number = 0;
    let durationCount: number = 0;

    for (const entry of inRange) {
      byAction[entry.action] = (byAction[entry.action] ?? 0) + 1;
      bySeverity[entry.severity] = (bySeverity[entry.severity] ?? 0) + 1;
      actorCounts.set(entry.actorId, (actorCounts.get(entry.actorId) ?? 0) + 1);
      const eKey: string = `${entry.entityType}:${entry.entityId}`;
      entityCounts.set(eKey, (entityCounts.get(eKey) ?? 0) + 1);
      if (entry.severity === "critical") criticalEvents.push(entry);
      if (entry.duration !== null) {
        durationSum += entry.duration;
        durationCount++;
      }
    }

    const topActors = [...actorCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([actorId, actionCount]) => ({ actorId, actionCount }));

    const topEntities = [...entityCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([key, actionCount]) => {
        const [entityType, entityId] = key.split(":");
        return { entityType, entityId, actionCount };
      });

    return {
      period: { from, to },
      totalEntries: inRange.length,
      byAction: byAction as Record<AuditAction, number>,
      bySeverity: bySeverity as Record<AuditSeverity, number>,
      topActors,
      topEntities,
      criticalEvents,
      averageDuration: durationCount > 0 ? durationSum / durationCount : 0,
    };
  }

  public async applyRetention(policy: RetentionPolicy): Promise<number> {
    const now: Date = new Date();
    let removed: number = 0;
    const toRemove: string[] = [];

    for (const [id, entry] of this.store) {
      if (policy.excludeSeverities.includes(entry.severity)) continue;
      const ageMs: number = now.getTime() - entry.timestamp.getTime();
      if (ageMs > policy.maxAge || entry.timestamp < policy.archiveBefore) {
        toRemove.push(id);
      }
    }

    if (this.store.size - toRemove.length > policy.maxEntries) {
      const remaining: AuditEntryData[] = [...this.store.values()]
        .filter((e) => !toRemove.includes(e.id))
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      const excess: number = remaining.length - policy.maxEntries;
      for (let i = 0; i < excess; i++) {
        toRemove.push(remaining[i].id);
      }
    }

    for (const id of toRemove) {
      this.store.delete(id);
      removed++;
    }
    return removed;
  }

  public async count(): Promise<number> {
    return this.store.size;
  }

  private applySearchFilters(entries: AuditEntryData[], options: AuditSearchOptions): AuditEntryData[] {
    return entries.filter((e: AuditEntryData): boolean => {
      if (options.entityType && e.entityType !== options.entityType) return false;
      if (options.entityId && e.entityId !== options.entityId) return false;
      if (options.actorId && e.actorId !== options.actorId) return false;
      if (options.action && e.action !== options.action) return false;
      if (options.severity && e.severity !== options.severity) return false;
      if (options.severities && !options.severities.includes(e.severity)) return false;
      if (options.actions && !options.actions.includes(e.action)) return false;
      if (options.startDate && e.timestamp < options.startDate) return false;
      if (options.endDate && e.timestamp > options.endDate) return false;
      if (options.hasChanges !== undefined && (e.changes.length > 0) !== options.hasChanges) return false;
      if (options.changedFields) {
        const fields: string[] = e.changes.map((c: FieldChange) => c.field);
        if (!options.changedFields.some((f: string) => fields.includes(f))) return false;
      }
      if (options.minDuration !== undefined && (e.duration === null || e.duration < options.minDuration)) return false;
      if (options.maxDuration !== undefined && (e.duration === null || e.duration > options.maxDuration)) return false;
      if (options.textSearch) {
        const searchLower: string = options.textSearch.toLowerCase();
        const matchesEntity: boolean = e.entityType.toLowerCase().includes(searchLower) || e.entityId.toLowerCase().includes(searchLower);
        const matchesActor: boolean = e.actorId.toLowerCase().includes(searchLower);
        if (!matchesEntity && !matchesActor) return false;
      }
      return true;
    });
  }
}
