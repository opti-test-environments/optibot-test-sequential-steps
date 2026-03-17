/**
 * Audit trail model for tracking data pipeline operations.
 */

/** Audit action types */
export type AuditAction = "create" | "read" | "update" | "delete" | "export" | "import" | "process";

/** Audit severity level */
export type AuditSeverity = "info" | "warning" | "error" | "critical";

/** Structured change record */
export interface FieldChange {
  readonly field: string;
  readonly oldValue: unknown;
  readonly newValue: unknown;
}

/** Full audit entry data */
export interface AuditEntryData {
  readonly id: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly action: AuditAction;
  readonly severity: AuditSeverity;
  readonly actorId: string;
  readonly changes: readonly FieldChange[];
  readonly metadata: Record<string, unknown>;
  readonly timestamp: Date;
  readonly duration: number | null;
}

/** Query options for audit log search */
export interface AuditQueryOptions {
  readonly entityType?: string;
  readonly entityId?: string;
  readonly action?: AuditAction;
  readonly actorId?: string;
  readonly startDate?: Date;
  readonly endDate?: Date;
  readonly severity?: AuditSeverity;
  readonly limit?: number;
  readonly offset?: number;
}

export class AuditEntry {
  public readonly id: string;
  public readonly entityType: string;
  public readonly entityId: string;
  public readonly action: AuditAction;
  public severity: AuditSeverity;
  public readonly actorId: string;
  public readonly timestamp: Date;
  public duration: number | null;
  public metadata: Record<string, unknown>;
  private changes: FieldChange[];

  constructor(
    id: string,
    entityType: string,
    entityId: string,
    action: AuditAction,
    actorId: string
  ) {
    this.id = id;
    this.entityType = entityType;
    this.entityId = entityId;
    this.action = action;
    this.severity = "info";
    this.actorId = actorId;
    this.timestamp = new Date();
    this.duration = null;
    this.metadata = {};
    this.changes = [];
  }

  public addChange(field: string, oldValue: unknown, newValue: unknown): void {
    this.changes.push({ field, oldValue, newValue });
  }

  public getChanges(): readonly FieldChange[] {
    return [...this.changes];
  }

  public hasChanges(): boolean {
    return this.changes.length > 0;
  }

  public getChangedFields(): string[] {
    return this.changes.map((c) => c.field);
  }

  public setSeverity(severity: AuditSeverity): void {
    this.severity = severity;
  }

  public setDuration(ms: number): void {
    this.duration = ms;
  }

  public matchesQuery(query: AuditQueryOptions): boolean {
    if (query.entityType && this.entityType !== query.entityType) return false;
    if (query.entityId && this.entityId !== query.entityId) return false;
    if (query.action && this.action !== query.action) return false;
    if (query.actorId && this.actorId !== query.actorId) return false;
    if (query.severity && this.severity !== query.severity) return false;
    if (query.startDate && this.timestamp < query.startDate) return false;
    if (query.endDate && this.timestamp > query.endDate) return false;
    return true;
  }

  public toData(): AuditEntryData {
    return {
      id: this.id,
      entityType: this.entityType,
      entityId: this.entityId,
      action: this.action,
      severity: this.severity,
      actorId: this.actorId,
      changes: [...this.changes],
      metadata: { ...this.metadata },
      timestamp: this.timestamp,
      duration: this.duration,
    };
  }
}

export class AuditLog {
  private entries: AuditEntry[];

  constructor() {
    this.entries = [];
  }

  public add(entry: AuditEntry): void {
    this.entries.push(entry);
  }

  public query(options: AuditQueryOptions): AuditEntryData[] {
    let results = this.entries.filter((e) => e.matchesQuery(options));
    results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    const offset = options.offset ?? 0;
    const limit = options.limit ?? results.length;
    results = results.slice(offset, offset + limit);
    return results.map((e) => e.toData());
  }

  public count(): number {
    return this.entries.length;
  }

  public clear(): void {
    this.entries = [];
  }
}
