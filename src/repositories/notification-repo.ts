/**
 * Notification repository with delivery tracking and analytics.
 */

import type { NotificationData, NotificationPriority, DeliveryStatus, NotificationChannel } from "../models/notification.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";

/** Notification query filters */
export interface NotificationQueryFilters {
  readonly channelType?: NotificationChannel["type"];
  readonly priority?: NotificationPriority;
  readonly deliveryStatus?: DeliveryStatus;
  readonly scheduledBefore?: Date;
  readonly scheduledAfter?: Date;
  readonly sentBefore?: Date;
  readonly sentAfter?: Date;
  readonly maxAttempts?: number;
}

/** Delivery statistics */
export interface DeliveryStatistics {
  readonly total: number;
  readonly delivered: number;
  readonly failed: number;
  readonly bounced: number;
  readonly pending: number;
  readonly deliveryRate: number;
  readonly bounceRate: number;
  readonly averageAttempts: number;
  readonly byChannel: Record<string, { delivered: number; failed: number; total: number }>;
  readonly byPriority: Record<NotificationPriority, number>;
}

/** Notification batch */
export interface NotificationBatch {
  readonly batchId: string;
  readonly notifications: readonly NotificationData[];
  readonly createdAt: Date;
  readonly status: "pending" | "processing" | "completed";
}

export class NotificationRepository {
  private readonly store: Map<string, NotificationData>;
  private readonly batches: Map<string, NotificationBatch>;

  constructor() {
    this.store = new Map();
    this.batches = new Map();
  }

  public async findById(id: string): Promise<NotificationData | null> {
    return this.store.get(id) ?? null;
  }

  public async findMany(
    filters: NotificationQueryFilters,
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<NotificationData>> {
    const results: NotificationData[] = this.applyFilters([...this.store.values()], filters);
    results.sort((a, b) => (b.scheduledAt?.getTime() ?? 0) - (a.scheduledAt?.getTime() ?? 0));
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

  public async findPendingForDelivery(limit: number): Promise<NotificationData[]> {
    const now: Date = new Date();
    return [...this.store.values()]
      .filter((n: NotificationData) => {
        if (n.deliveryStatus !== "queued" && n.deliveryStatus !== "failed") return false;
        if (n.deliveryStatus === "failed" && n.attempts >= n.maxAttempts) return false;
        if (n.scheduledAt && n.scheduledAt > now) return false;
        return true;
      })
      .sort((a, b) => {
        const priorityOrder: Record<NotificationPriority, number> = { critical: 0, high: 1, normal: 2, low: 3 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      })
      .slice(0, limit);
  }

  public async create(notification: NotificationData): Promise<NotificationData> {
    if (this.store.has(notification.id)) {
      throw new Error(`Notification ${notification.id} already exists`);
    }
    this.store.set(notification.id, notification);
    return notification;
  }

  public async updateDeliveryStatus(
    id: string,
    status: DeliveryStatus,
    sentAt?: Date
  ): Promise<NotificationData> {
    const existing: NotificationData | undefined = this.store.get(id);
    if (!existing) throw new Error(`Notification ${id} not found`);
    const updated: NotificationData = {
      ...existing,
      deliveryStatus: status,
      sentAt: sentAt ?? existing.sentAt,
      attempts: status === "sending" ? existing.attempts + 1 : existing.attempts,
    };
    this.store.set(id, updated);
    return updated;
  }

  public async createBatch(batchId: string, notifications: readonly NotificationData[]): Promise<NotificationBatch> {
    for (const notification of notifications) {
      await this.create(notification);
    }
    const batch: NotificationBatch = {
      batchId,
      notifications,
      createdAt: new Date(),
      status: "pending",
    };
    this.batches.set(batchId, batch);
    return batch;
  }

  public async getDeliveryStatistics(filters?: NotificationQueryFilters): Promise<DeliveryStatistics> {
    let notifications: NotificationData[] = [...this.store.values()];
    if (filters) {
      notifications = this.applyFilters(notifications, filters);
    }
    const byChannel: Record<string, { delivered: number; failed: number; total: number }> = {};
    const byPriority: Record<string, number> = {} as Record<NotificationPriority, number>;
    let delivered: number = 0;
    let failed: number = 0;
    let bounced: number = 0;
    let pending: number = 0;
    let totalAttempts: number = 0;

    for (const n of notifications) {
      totalAttempts += n.attempts;
      if (n.deliveryStatus === "delivered") delivered++;
      else if (n.deliveryStatus === "failed") failed++;
      else if (n.deliveryStatus === "bounced") bounced++;
      else pending++;

      byPriority[n.priority] = (byPriority[n.priority] ?? 0) + 1;

      const channelType: string = n.channel.type;
      if (!byChannel[channelType]) {
        byChannel[channelType] = { delivered: 0, failed: 0, total: 0 };
      }
      byChannel[channelType].total++;
      if (n.deliveryStatus === "delivered") byChannel[channelType].delivered++;
      if (n.deliveryStatus === "failed" || n.deliveryStatus === "bounced") byChannel[channelType].failed++;
    }

    const total: number = notifications.length;
    return {
      total,
      delivered,
      failed,
      bounced,
      pending,
      deliveryRate: total > 0 ? delivered / total : 0,
      bounceRate: total > 0 ? bounced / total : 0,
      averageAttempts: total > 0 ? totalAttempts / total : 0,
      byChannel,
      byPriority: byPriority as Record<NotificationPriority, number>,
    };
  }

  public async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  private applyFilters(notifications: NotificationData[], filters: NotificationQueryFilters): NotificationData[] {
    return notifications.filter((n: NotificationData): boolean => {
      if (filters.channelType && n.channel.type !== filters.channelType) return false;
      if (filters.priority && n.priority !== filters.priority) return false;
      if (filters.deliveryStatus && n.deliveryStatus !== filters.deliveryStatus) return false;
      if (filters.maxAttempts !== undefined && n.attempts > filters.maxAttempts) return false;
      if (filters.scheduledBefore && n.scheduledAt && n.scheduledAt > filters.scheduledBefore) return false;
      if (filters.scheduledAfter && n.scheduledAt && n.scheduledAt < filters.scheduledAfter) return false;
      if (filters.sentBefore && n.sentAt && n.sentAt > filters.sentBefore) return false;
      if (filters.sentAfter && n.sentAt && n.sentAt < filters.sentAfter) return false;
      return true;
    });
  }
}
