/**
 * Order repository with status tracking and aggregation.
 */

import type { OrderData, OrderLineItem, ShippingAddress } from "../models/order.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";

/** Order query filters */
export interface OrderQueryFilters {
  readonly userId?: string;
  readonly statusKind?: string;
  readonly minTotal?: number;
  readonly maxTotal?: number;
  readonly createdAfter?: Date;
  readonly createdBefore?: Date;
  readonly hasProduct?: string;
}

/** Order summary for dashboard views */
export interface OrderSummary {
  readonly totalOrders: number;
  readonly totalRevenue: number;
  readonly averageOrderValue: number;
  readonly statusDistribution: Record<string, number>;
  readonly topProducts: readonly { readonly productId: string; readonly quantity: number; readonly revenue: number }[];
}

/** Order timeline entry */
export interface OrderTimelineEntry {
  readonly orderId: string;
  readonly event: string;
  readonly timestamp: Date;
  readonly details: Record<string, unknown>;
}

export class OrderRepository {
  private readonly store: Map<string, OrderData>;
  private readonly timelines: Map<string, OrderTimelineEntry[]>;

  constructor() {
    this.store = new Map();
    this.timelines = new Map();
  }

  public async findById(id: string): Promise<OrderData | null> {
    return this.store.get(id) ?? null;
  }

  public async findByUserId(
    userId: string,
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<OrderData>> {
    const userOrders: OrderData[] = [...this.store.values()].filter(
      (o: OrderData) => o.userId === userId
    );
    userOrders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const meta = computeOffsetMetadata(userOrders.length, page, pageSize);
    return {
      items: userOrders.slice(meta.startIndex, meta.endIndex),
      page,
      pageSize,
      totalItems: userOrders.length,
      totalPages: meta.totalPages,
      hasNextPage: meta.hasNext,
      hasPreviousPage: meta.hasPrevious,
    };
  }

  public async findMany(
    filters: OrderQueryFilters,
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<OrderData>> {
    let results: OrderData[] = [...this.store.values()];
    results = this.applyFilters(results, filters);
    results.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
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

  public async create(order: OrderData): Promise<OrderData> {
    if (this.store.has(order.id)) {
      throw new Error(`Order with id ${order.id} already exists`);
    }
    this.store.set(order.id, order);
    this.addTimelineEntry(order.id, "created", { userId: order.userId, itemCount: order.items.length });
    return order;
  }

  public async updateStatus(id: string, status: OrderData["status"]): Promise<OrderData> {
    const existing: OrderData | undefined = this.store.get(id);
    if (!existing) {
      throw new Error(`Order with id ${id} not found`);
    }
    const updated: OrderData = { ...existing, status };
    this.store.set(id, updated);
    this.addTimelineEntry(id, `status_changed_to_${status.kind}`, { previousStatus: existing.status.kind });
    return updated;
  }

  public async updateShippingAddress(id: string, address: ShippingAddress): Promise<OrderData> {
    const existing: OrderData | undefined = this.store.get(id);
    if (!existing) {
      throw new Error(`Order with id ${id} not found`);
    }
    const updated: OrderData = { ...existing, shippingAddress: address };
    this.store.set(id, updated);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    this.timelines.delete(id);
    return this.store.delete(id);
  }

  public async getSummary(filters?: OrderQueryFilters): Promise<OrderSummary> {
    let orders: OrderData[] = [...this.store.values()];
    if (filters) {
      orders = this.applyFilters(orders, filters);
    }
    const statusDistribution: Record<string, number> = {};
    const productMap: Map<string, { quantity: number; revenue: number }> = new Map();
    let totalRevenue: number = 0;

    for (const order of orders) {
      statusDistribution[order.status.kind] = (statusDistribution[order.status.kind] ?? 0) + 1;
      for (const item of order.items) {
        const lineTotal: number = item.unitPrice * item.quantity;
        totalRevenue += lineTotal;
        const existing = productMap.get(item.productId);
        if (existing) {
          existing.quantity += item.quantity;
          existing.revenue += lineTotal;
        } else {
          productMap.set(item.productId, { quantity: item.quantity, revenue: lineTotal });
        }
      }
    }

    const topProducts = [...productMap.entries()]
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 10)
      .map(([productId, data]) => ({ productId, ...data }));

    return {
      totalOrders: orders.length,
      totalRevenue,
      averageOrderValue: orders.length > 0 ? totalRevenue / orders.length : 0,
      statusDistribution,
      topProducts,
    };
  }

  public async getTimeline(orderId: string): Promise<readonly OrderTimelineEntry[]> {
    return this.timelines.get(orderId) ?? [];
  }

  public async countByStatus(statusKind: string): Promise<number> {
    return [...this.store.values()].filter((o: OrderData) => o.status.kind === statusKind).length;
  }

  private addTimelineEntry(orderId: string, event: string, details: Record<string, unknown>): void {
    if (!this.timelines.has(orderId)) {
      this.timelines.set(orderId, []);
    }
    this.timelines.get(orderId)!.push({ orderId, event, timestamp: new Date(), details });
  }

  private applyFilters(orders: OrderData[], filters: OrderQueryFilters): OrderData[] {
    return orders.filter((o: OrderData): boolean => {
      if (filters.userId && o.userId !== filters.userId) return false;
      if (filters.statusKind && o.status.kind !== filters.statusKind) return false;
      if (filters.createdAfter && o.createdAt < filters.createdAfter) return false;
      if (filters.createdBefore && o.createdAt > filters.createdBefore) return false;
      if (filters.hasProduct && !o.items.some((i: OrderLineItem) => i.productId === filters.hasProduct)) return false;
      if (filters.minTotal !== undefined || filters.maxTotal !== undefined) {
        const total: number = o.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
        if (filters.minTotal !== undefined && total < filters.minTotal) return false;
        if (filters.maxTotal !== undefined && total > filters.maxTotal) return false;
      }
      return true;
    });
  }
}
