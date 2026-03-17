/**
 * Payment repository with transaction tracking and reconciliation.
 */

import type { PaymentTransaction, PaymentStatus, PaymentMethod, RefundDetails } from "../models/payment.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";

/** Payment query filters */
export interface PaymentQueryFilters {
  readonly orderId?: string;
  readonly status?: PaymentStatus;
  readonly methodType?: PaymentMethod["type"];
  readonly minAmount?: number;
  readonly maxAmount?: number;
  readonly currency?: string;
  readonly createdAfter?: Date;
  readonly createdBefore?: Date;
}

/** Payment reconciliation report */
export interface ReconciliationReport {
  readonly period: { readonly from: Date; readonly to: Date };
  readonly totalTransactions: number;
  readonly totalAmount: number;
  readonly byStatus: Record<PaymentStatus, { readonly count: number; readonly amount: number }>;
  readonly byMethod: Record<string, { readonly count: number; readonly amount: number }>;
  readonly byCurrency: Record<string, { readonly count: number; readonly amount: number }>;
  readonly refundTotal: number;
  readonly netRevenue: number;
}

/** Internal storage type */
interface StoredPayment {
  readonly transaction: PaymentTransaction;
  readonly refunds: readonly RefundDetails[];
}

export class PaymentRepository {
  private readonly store: Map<string, StoredPayment>;

  constructor() {
    this.store = new Map();
  }

  public async findById(id: string): Promise<PaymentTransaction | null> {
    const stored: StoredPayment | undefined = this.store.get(id);
    return stored?.transaction ?? null;
  }

  public async findByOrderId(orderId: string): Promise<PaymentTransaction[]> {
    const results: PaymentTransaction[] = [];
    for (const stored of this.store.values()) {
      if (stored.transaction.orderId === orderId) {
        results.push(stored.transaction);
      }
    }
    return results;
  }

  public async findMany(
    filters: PaymentQueryFilters,
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<PaymentTransaction>> {
    let transactions: PaymentTransaction[] = [...this.store.values()].map((s) => s.transaction);
    transactions = this.applyFilters(transactions, filters);
    transactions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const meta = computeOffsetMetadata(transactions.length, page, pageSize);
    return {
      items: transactions.slice(meta.startIndex, meta.endIndex),
      page,
      pageSize,
      totalItems: transactions.length,
      totalPages: meta.totalPages,
      hasNextPage: meta.hasNext,
      hasPreviousPage: meta.hasPrevious,
    };
  }

  public async create(transaction: PaymentTransaction): Promise<PaymentTransaction> {
    if (this.store.has(transaction.id)) {
      throw new Error(`Payment ${transaction.id} already exists`);
    }
    this.store.set(transaction.id, { transaction, refunds: [] });
    return transaction;
  }

  public async updateStatus(id: string, status: PaymentStatus, processedAt: Date | null): Promise<PaymentTransaction> {
    const stored: StoredPayment | undefined = this.store.get(id);
    if (!stored) {
      throw new Error(`Payment ${id} not found`);
    }
    const updated: PaymentTransaction = { ...stored.transaction, status, processedAt };
    this.store.set(id, { ...stored, transaction: updated });
    return updated;
  }

  public async addRefund(paymentId: string, refund: RefundDetails): Promise<void> {
    const stored: StoredPayment | undefined = this.store.get(paymentId);
    if (!stored) {
      throw new Error(`Payment ${paymentId} not found`);
    }
    const totalRefunded: number = stored.refunds.reduce((s, r) => s + r.amount, 0);
    if (totalRefunded + refund.amount > stored.transaction.amount) {
      throw new Error("Refund would exceed original payment amount");
    }
    this.store.set(paymentId, { ...stored, refunds: [...stored.refunds, refund] });
  }

  public async getRefunds(paymentId: string): Promise<readonly RefundDetails[]> {
    const stored: StoredPayment | undefined = this.store.get(paymentId);
    return stored?.refunds ?? [];
  }

  public async reconcile(from: Date, to: Date): Promise<ReconciliationReport> {
    const inRange: StoredPayment[] = [...this.store.values()].filter(
      (s) => s.transaction.createdAt >= from && s.transaction.createdAt <= to
    );

    const byStatus: Record<string, { count: number; amount: number }> = {} as Record<
      PaymentStatus,
      { count: number; amount: number }
    >;
    const byMethod: Record<string, { count: number; amount: number }> = {};
    const byCurrency: Record<string, { count: number; amount: number }> = {};
    let totalAmount: number = 0;
    let refundTotal: number = 0;

    for (const stored of inRange) {
      const t: PaymentTransaction = stored.transaction;
      totalAmount += t.amount;

      const statusKey: string = t.status;
      if (!byStatus[statusKey]) byStatus[statusKey] = { count: 0, amount: 0 };
      byStatus[statusKey].count++;
      byStatus[statusKey].amount += t.amount;

      const methodKey: string = t.method.type;
      if (!byMethod[methodKey]) byMethod[methodKey] = { count: 0, amount: 0 };
      byMethod[methodKey].count++;
      byMethod[methodKey].amount += t.amount;

      if (!byCurrency[t.currency]) byCurrency[t.currency] = { count: 0, amount: 0 };
      byCurrency[t.currency].count++;
      byCurrency[t.currency].amount += t.amount;

      refundTotal += stored.refunds.reduce((s, r) => s + r.amount, 0);
    }

    return {
      period: { from, to },
      totalTransactions: inRange.length,
      totalAmount,
      byStatus: byStatus as Record<PaymentStatus, { readonly count: number; readonly amount: number }>,
      byMethod,
      byCurrency,
      refundTotal,
      netRevenue: totalAmount - refundTotal,
    };
  }

  public async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  private applyFilters(
    transactions: PaymentTransaction[],
    filters: PaymentQueryFilters
  ): PaymentTransaction[] {
    return transactions.filter((t: PaymentTransaction): boolean => {
      if (filters.orderId && t.orderId !== filters.orderId) return false;
      if (filters.status && t.status !== filters.status) return false;
      if (filters.methodType && t.method.type !== filters.methodType) return false;
      if (filters.currency && t.currency !== filters.currency) return false;
      if (filters.minAmount !== undefined && t.amount < filters.minAmount) return false;
      if (filters.maxAmount !== undefined && t.amount > filters.maxAmount) return false;
      if (filters.createdAfter && t.createdAt < filters.createdAfter) return false;
      if (filters.createdBefore && t.createdAt > filters.createdBefore) return false;
      return true;
    });
  }
}
