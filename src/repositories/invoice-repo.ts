/**
 * Invoice repository with aging reports and financial queries.
 */

import type { InvoiceData, InvoiceStatus, InvoiceLineItem } from "../models/invoice.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";

/** Invoice query filters */
export interface InvoiceQueryFilters {
  readonly customerId?: string;
  readonly status?: InvoiceStatus;
  readonly minTotal?: number;
  readonly maxTotal?: number;
  readonly issuedAfter?: Date;
  readonly issuedBefore?: Date;
  readonly dueAfter?: Date;
  readonly dueBefore?: Date;
  readonly isOverdue?: boolean;
}

/** Invoice aging bucket */
export interface AgingBucket {
  readonly label: string;
  readonly minDays: number;
  readonly maxDays: number;
  readonly count: number;
  readonly totalAmount: number;
  readonly invoiceIds: readonly string[];
}

/** Invoice financial summary */
export interface InvoiceFinancialSummary {
  readonly totalInvoiced: number;
  readonly totalPaid: number;
  readonly totalOutstanding: number;
  readonly totalOverdue: number;
  readonly averageInvoiceValue: number;
  readonly averageDaysToPayment: number;
  readonly statusBreakdown: Record<InvoiceStatus, number>;
}

export class InvoiceRepository {
  private readonly store: Map<string, InvoiceData>;

  constructor() {
    this.store = new Map();
  }

  public async findById(id: string): Promise<InvoiceData | null> {
    return this.store.get(id) ?? null;
  }

  public async findByCustomerId(customerId: string): Promise<InvoiceData[]> {
    return [...this.store.values()].filter((i: InvoiceData) => i.customerId === customerId);
  }

  public async findMany(
    filters: InvoiceQueryFilters,
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<InvoiceData>> {
    const results: InvoiceData[] = this.applyFilters([...this.store.values()], filters);
    results.sort((a, b) => b.issuedAt.getTime() - a.issuedAt.getTime());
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

  public async create(invoice: InvoiceData): Promise<InvoiceData> {
    if (this.store.has(invoice.id)) {
      throw new Error(`Invoice ${invoice.id} already exists`);
    }
    this.store.set(invoice.id, invoice);
    return invoice;
  }

  public async updateStatus(id: string, status: InvoiceStatus, paidAt?: Date): Promise<InvoiceData> {
    const existing: InvoiceData | undefined = this.store.get(id);
    if (!existing) throw new Error(`Invoice ${id} not found`);
    const updated: InvoiceData = { ...existing, status, paidAt: paidAt ?? existing.paidAt };
    this.store.set(id, updated);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  public async getAgingReport(): Promise<AgingBucket[]> {
    const now: Date = new Date();
    const buckets: Array<{ label: string; minDays: number; maxDays: number; count: number; totalAmount: number; invoiceIds: string[] }> = [
      { label: "Current", minDays: 0, maxDays: 30, count: 0, totalAmount: 0, invoiceIds: [] },
      { label: "31-60 days", minDays: 31, maxDays: 60, count: 0, totalAmount: 0, invoiceIds: [] },
      { label: "61-90 days", minDays: 61, maxDays: 90, count: 0, totalAmount: 0, invoiceIds: [] },
      { label: "90+ days", minDays: 91, maxDays: Infinity, count: 0, totalAmount: 0, invoiceIds: [] },
    ];

    for (const invoice of this.store.values()) {
      if (invoice.status !== "sent" && invoice.status !== "overdue") continue;
      const daysDue: number = Math.floor((now.getTime() - invoice.dueDate.getTime()) / (1000 * 60 * 60 * 24));
      const total: number = this.calculateInvoiceTotal(invoice.lineItems);
      for (const bucket of buckets) {
        if (daysDue >= bucket.minDays && daysDue <= bucket.maxDays) {
          bucket.count++;
          bucket.totalAmount += total;
          bucket.invoiceIds.push(invoice.id);
          break;
        }
      }
    }

    return buckets;
  }

  public async getFinancialSummary(customerId?: string): Promise<InvoiceFinancialSummary> {
    let invoices: InvoiceData[] = [...this.store.values()];
    if (customerId) {
      invoices = invoices.filter((i) => i.customerId === customerId);
    }
    const statusBreakdown: Record<string, number> = {} as Record<InvoiceStatus, number>;
    let totalInvoiced: number = 0;
    let totalPaid: number = 0;
    let totalOutstanding: number = 0;
    let totalOverdue: number = 0;
    let paymentDaysSum: number = 0;
    let paidCount: number = 0;

    for (const invoice of invoices) {
      const total: number = this.calculateInvoiceTotal(invoice.lineItems);
      totalInvoiced += total;
      statusBreakdown[invoice.status] = (statusBreakdown[invoice.status] ?? 0) + 1;

      if (invoice.status === "paid" && invoice.paidAt) {
        totalPaid += total;
        paidCount++;
        paymentDaysSum += Math.floor((invoice.paidAt.getTime() - invoice.issuedAt.getTime()) / (1000 * 60 * 60 * 24));
      } else if (invoice.status === "sent" || invoice.status === "overdue") {
        totalOutstanding += total;
        if (invoice.status === "overdue") {
          totalOverdue += total;
        }
      }
    }

    return {
      totalInvoiced,
      totalPaid,
      totalOutstanding,
      totalOverdue,
      averageInvoiceValue: invoices.length > 0 ? totalInvoiced / invoices.length : 0,
      averageDaysToPayment: paidCount > 0 ? paymentDaysSum / paidCount : 0,
      statusBreakdown: statusBreakdown as Record<InvoiceStatus, number>,
    };
  }

  private calculateInvoiceTotal(items: readonly InvoiceLineItem[]): number {
    return items.reduce((sum: number, item: InvoiceLineItem) => {
      const lineTotal: number = item.quantity * item.unitPrice;
      return sum + lineTotal + lineTotal * item.taxRate;
    }, 0);
  }

  private applyFilters(invoices: InvoiceData[], filters: InvoiceQueryFilters): InvoiceData[] {
    const now: Date = new Date();
    return invoices.filter((i: InvoiceData): boolean => {
      if (filters.customerId && i.customerId !== filters.customerId) return false;
      if (filters.status && i.status !== filters.status) return false;
      if (filters.issuedAfter && i.issuedAt < filters.issuedAfter) return false;
      if (filters.issuedBefore && i.issuedAt > filters.issuedBefore) return false;
      if (filters.dueAfter && i.dueDate < filters.dueAfter) return false;
      if (filters.dueBefore && i.dueDate > filters.dueBefore) return false;
      if (filters.isOverdue !== undefined) {
        const isOverdue: boolean = i.status === "sent" && now > i.dueDate;
        if (filters.isOverdue !== isOverdue) return false;
      }
      if (filters.minTotal !== undefined || filters.maxTotal !== undefined) {
        const total: number = this.calculateInvoiceTotal(i.lineItems);
        if (filters.minTotal !== undefined && total < filters.minTotal) return false;
        if (filters.maxTotal !== undefined && total > filters.maxTotal) return false;
      }
      return true;
    });
  }
}
