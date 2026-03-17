/**
 * Notification domain model for messaging pipelines.
 */

/** Notification channel discriminated union */
export type NotificationChannel =
  | { readonly type: "email"; readonly to: string; readonly subject: string }
  | { readonly type: "sms"; readonly phoneNumber: string }
  | { readonly type: "push"; readonly deviceToken: string; readonly badge?: number }
  | { readonly type: "webhook"; readonly url: string; readonly headers: Record<string, string> };

/** Notification priority */
export type NotificationPriority = "low" | "normal" | "high" | "critical";

/** Notification delivery status */
export type DeliveryStatus = "queued" | "sending" | "delivered" | "failed" | "bounced";

/** Serialized notification data */
export interface NotificationData {
  readonly id: string;
  readonly channel: NotificationChannel;
  readonly priority: NotificationPriority;
  readonly body: string;
  readonly deliveryStatus: DeliveryStatus;
  readonly scheduledAt: Date | null;
  readonly sentAt: Date | null;
  readonly attempts: number;
  readonly maxAttempts: number;
}

export class Notification {
  public readonly id: string;
  public channel: NotificationChannel;
  public priority: NotificationPriority;
  public body: string;
  public deliveryStatus: DeliveryStatus;
  public scheduledAt: Date | null;
  public sentAt: Date | null;
  public attempts: number;
  public readonly maxAttempts: number;
  private readonly createdAt: Date;

  constructor(id: string, channel: NotificationChannel, body: string, priority: NotificationPriority = "normal") {
    this.id = id;
    this.channel = channel;
    this.body = body;
    this.priority = priority;
    this.deliveryStatus = "queued";
    this.scheduledAt = null;
    this.sentAt = null;
    this.attempts = 0;
    this.maxAttempts = priority === "critical" ? 5 : 3;
    this.createdAt = new Date();
  }

  public schedule(date: Date): void {
    if (this.deliveryStatus !== "queued") {
      throw new Error("Can only schedule queued notifications");
    }
    if (date <= new Date()) {
      throw new Error("Scheduled date must be in the future");
    }
    this.scheduledAt = date;
  }

  public send(): void {
    if (this.deliveryStatus !== "queued" && this.deliveryStatus !== "failed") {
      throw new Error(`Cannot send notification in ${this.deliveryStatus} status`);
    }
    this.attempts++;
    this.deliveryStatus = "sending";
  }

  public markDelivered(): void {
    if (this.deliveryStatus !== "sending") {
      throw new Error("Can only mark sending notifications as delivered");
    }
    this.deliveryStatus = "delivered";
    this.sentAt = new Date();
  }

  public markFailed(): void {
    if (this.deliveryStatus !== "sending") {
      throw new Error("Can only mark sending notifications as failed");
    }
    this.deliveryStatus = this.attempts >= this.maxAttempts ? "bounced" : "failed";
  }

  public canRetry(): boolean {
    return this.deliveryStatus === "failed" && this.attempts < this.maxAttempts;
  }

  public getChannelDescription(): string {
    switch (this.channel.type) {
      case "email": return `Email to ${this.channel.to}`;
      case "sms": return `SMS to ${this.channel.phoneNumber}`;
      case "push": return `Push to device ${this.channel.deviceToken.slice(0, 8)}...`;
      case "webhook": return `Webhook to ${this.channel.url}`;
    }
  }

  public getAge(): number {
    return Date.now() - this.createdAt.getTime();
  }

  public validate(): string[] {
    const errors: string[] = [];
    if (this.body.trim().length === 0) errors.push("Body is required");
    if (this.body.length > 10000) errors.push("Body exceeds maximum length");
    if (this.channel.type === "email" && !this.channel.to.includes("@")) {
      errors.push("Invalid email address");
    }
    if (this.channel.type === "sms" && this.channel.phoneNumber.length < 10) {
      errors.push("Invalid phone number");
    }
    return errors;
  }

  public toData(): NotificationData {
    return {
      id: this.id,
      channel: this.channel,
      priority: this.priority,
      body: this.body,
      deliveryStatus: this.deliveryStatus,
      scheduledAt: this.scheduledAt,
      sentAt: this.sentAt,
      attempts: this.attempts,
      maxAttempts: this.maxAttempts,
    };
  }
}
