/**
 * Report repository with scheduling, templates, and output management.
 */

/** Report status */
export type ReportStatus = "draft" | "scheduled" | "generating" | "completed" | "failed" | "archived";

/** Report output format */
export type ReportFormat = "pdf" | "csv" | "json" | "html" | "xlsx";

/** Report parameter definition */
export interface ReportParameter {
  readonly name: string;
  readonly type: "string" | "number" | "date" | "boolean" | "select";
  readonly required: boolean;
  readonly defaultValue?: unknown;
  readonly options?: readonly string[];
  readonly label: string;
  readonly description: string;
}

/** Report template definition */
export interface ReportTemplate {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: string;
  readonly parameters: readonly ReportParameter[];
  readonly defaultFormat: ReportFormat;
  readonly supportedFormats: readonly ReportFormat[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Report schedule */
export interface ReportSchedule {
  readonly cronExpression: string;
  readonly timezone: string;
  readonly enabled: boolean;
  readonly nextRunAt: Date | null;
  readonly lastRunAt: Date | null;
}

/** Generated report data */
export interface GeneratedReport {
  readonly id: string;
  readonly templateId: string;
  readonly title: string;
  readonly description: string;
  readonly parameters: Record<string, unknown>;
  readonly format: ReportFormat;
  readonly status: ReportStatus;
  readonly schedule: ReportSchedule | null;
  readonly generatedAt: Date | null;
  readonly fileSize: number | null;
  readonly rowCount: number | null;
  readonly duration: number | null;
  readonly errorMessage: string | null;
  readonly createdAt: Date;
  readonly createdBy: string;
}

/** Report execution context */
export interface ReportExecutionContext {
  readonly reportId: string;
  readonly startedAt: Date;
  readonly parameters: Record<string, unknown>;
  readonly progressPercent: number;
  readonly currentStep: string;
  readonly estimatedCompletion: Date | null;
}

export class ReportRepository {
  private readonly templates: Map<string, ReportTemplate>;
  private readonly reports: Map<string, GeneratedReport>;
  private readonly executions: Map<string, ReportExecutionContext>;

  constructor() {
    this.templates = new Map();
    this.reports = new Map();
    this.executions = new Map();
  }

  public async createTemplate(template: ReportTemplate): Promise<ReportTemplate> {
    if (this.templates.has(template.id)) {
      throw new Error(`Template ${template.id} already exists`);
    }
    this.templates.set(template.id, template);
    return template;
  }

  public async getTemplate(id: string): Promise<ReportTemplate | null> {
    return this.templates.get(id) ?? null;
  }

  public async listTemplates(category?: string): Promise<ReportTemplate[]> {
    let templates: ReportTemplate[] = [...this.templates.values()];
    if (category) {
      templates = templates.filter((t: ReportTemplate) => t.category === category);
    }
    return templates.sort((a, b) => a.name.localeCompare(b.name));
  }

  public async createReport(report: GeneratedReport): Promise<GeneratedReport> {
    if (this.reports.has(report.id)) {
      throw new Error(`Report ${report.id} already exists`);
    }
    const template: ReportTemplate | undefined = this.templates.get(report.templateId);
    if (template) {
      this.validateReportParameters(report.parameters, template.parameters);
    }
    this.reports.set(report.id, report);
    return report;
  }

  public async getReport(id: string): Promise<GeneratedReport | null> {
    return this.reports.get(id) ?? null;
  }

  public async updateReportStatus(
    id: string,
    status: ReportStatus,
    details?: Partial<Pick<GeneratedReport, "fileSize" | "rowCount" | "duration" | "errorMessage" | "generatedAt">>
  ): Promise<GeneratedReport> {
    const existing: GeneratedReport | undefined = this.reports.get(id);
    if (!existing) throw new Error(`Report ${id} not found`);
    const updated: GeneratedReport = {
      ...existing,
      status,
      fileSize: details?.fileSize ?? existing.fileSize,
      rowCount: details?.rowCount ?? existing.rowCount,
      duration: details?.duration ?? existing.duration,
      errorMessage: details?.errorMessage ?? existing.errorMessage,
      generatedAt: details?.generatedAt ?? existing.generatedAt,
    };
    this.reports.set(id, updated);
    return updated;
  }

  public async listReports(filters?: {
    readonly templateId?: string;
    readonly status?: ReportStatus;
    readonly createdBy?: string;
    readonly createdAfter?: Date;
    readonly createdBefore?: Date;
  }): Promise<GeneratedReport[]> {
    let reports: GeneratedReport[] = [...this.reports.values()];
    if (filters) {
      reports = reports.filter((r: GeneratedReport): boolean => {
        if (filters.templateId && r.templateId !== filters.templateId) return false;
        if (filters.status && r.status !== filters.status) return false;
        if (filters.createdBy && r.createdBy !== filters.createdBy) return false;
        if (filters.createdAfter && r.createdAt < filters.createdAfter) return false;
        if (filters.createdBefore && r.createdAt > filters.createdBefore) return false;
        return true;
      });
    }
    return reports.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async startExecution(context: ReportExecutionContext): Promise<void> {
    this.executions.set(context.reportId, context);
  }

  public async updateProgress(reportId: string, percent: number, step: string): Promise<void> {
    const existing: ReportExecutionContext | undefined = this.executions.get(reportId);
    if (!existing) throw new Error(`No active execution for report ${reportId}`);
    this.executions.set(reportId, { ...existing, progressPercent: percent, currentStep: step });
  }

  public async getExecution(reportId: string): Promise<ReportExecutionContext | null> {
    return this.executions.get(reportId) ?? null;
  }

  public async getScheduledReports(): Promise<GeneratedReport[]> {
    return [...this.reports.values()].filter(
      (r: GeneratedReport) => r.schedule !== null && r.schedule.enabled
    );
  }

  public async deleteReport(id: string): Promise<boolean> {
    this.executions.delete(id);
    return this.reports.delete(id);
  }

  private validateReportParameters(
    params: Record<string, unknown>,
    definitions: readonly ReportParameter[]
  ): void {
    for (const def of definitions) {
      if (def.required && !(def.name in params) && def.defaultValue === undefined) {
        throw new Error(`Required parameter "${def.name}" is missing`);
      }
      if (def.name in params && def.options) {
        const value: unknown = params[def.name];
        if (typeof value === "string" && !def.options.includes(value)) {
          throw new Error(`Parameter "${def.name}" must be one of: ${def.options.join(", ")}`);
        }
      }
    }
  }
}
