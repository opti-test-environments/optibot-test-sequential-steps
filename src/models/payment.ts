/**
 * Payment domain model with multiple payment method support.
 */

/** Payment method discriminated union */
export type PaymentMethod =
  | { readonly type: "credit_card"; readonly last4: string; readonly brand: string; readonly expiryMonth: number; readonly expiryYear: number }
  | { readonly type: "bank_transfer"; readonly bankName: string; readonly accountLast4: string }
  | { readonly type: "digital_wallet"; readonly provider: string; readonly walletId: string };

/** Payment status */
export type PaymentStatus = "pending" | "processing" | "completed" | "failed" | "refunded";

/** Payment transaction record */
export interface PaymentTransaction {
  readonly id: string;
  readonly orderId: string;
  readonly amount: number;
  readonly currency: string;
  readonly method: PaymentMethod;
  readonly status: PaymentStatus;
  readonly createdAt: Date;
  readonly processedAt: Date | null;
}

/** Refund details */
export interface RefundDetails {
  readonly transactionId: string;
  readonly amount: number;
  readonly reason: string;
  readonly refundedAt: Date;
}

export class Payment {
  public readonly id: string;
  public readonly orderId: string;
  public amount: number;
  public readonly currency: string;
  public method: PaymentMethod;
  public status: PaymentStatus;
  public readonly createdAt: Date;
  public processedAt: Date | null;
  private refunds: RefundDetails[];

  constructor(id: string, orderId: string, amount: number, currency: string, method: PaymentMethod) {
    this.id = id;
    this.orderId = orderId;
    this.amount = amount;
    this.currency = currency;
    this.method = method;
    this.status = "pending";
    this.createdAt = new Date();
    this.processedAt = null;
    this.refunds = [];
  }

  public process(): void {
    if (this.status !== "pending") {
      throw new Error(`Cannot process payment in ${this.status} status`);
    }
    this.status = "processing";
  }

  public complete(): void {
    if (this.status !== "processing") {
      throw new Error(`Cannot complete payment in ${this.status} status`);
    }
    this.status = "completed";
    this.processedAt = new Date();
  }

  public fail(): void {
    if (this.status !== "processing") {
      throw new Error(`Cannot fail payment in ${this.status} status`);
    }
    this.status = "failed";
    this.processedAt = new Date();
  }

  public refund(refundId: string, amount: number, reason: string): RefundDetails {
    if (this.status !== "completed") {
      throw new Error("Can only refund completed payments");
    }
    const totalRefunded = this.refunds.reduce((sum, r) => sum + r.amount, 0);
    if (totalRefunded + amount > this.amount) {
      throw new Error("Refund amount exceeds payment amount");
    }
    const refund: RefundDetails = {
      transactionId: refundId,
      amount,
      reason,
      refundedAt: new Date(),
    };
    this.refunds.push(refund);
    if (totalRefunded + amount === this.amount) {
      this.status = "refunded";
    }
    return refund;
  }

  public getRefunds(): readonly RefundDetails[] {
    return [...this.refunds];
  }

  public getTotalRefunded(): number {
    return this.refunds.reduce((sum, r) => sum + r.amount, 0);
  }

  public getMethodDescription(): string {
    switch (this.method.type) {
      case "credit_card": return `${this.method.brand} ending in ${this.method.last4}`;
      case "bank_transfer": return `Bank transfer from ${this.method.bankName} (${this.method.accountLast4})`;
      case "digital_wallet": return `${this.method.provider} wallet`;
    }
  }

  public toTransaction(): PaymentTransaction {
    return {
      id: this.id,
      orderId: this.orderId,
      amount: this.amount,
      currency: this.currency,
      method: this.method,
      status: this.status,
      createdAt: this.createdAt,
      processedAt: this.processedAt,
    };
  }
}
