/**
 * Order domain model for e-commerce pipeline processing.
 */

/** Order status as a discriminated union */
export type OrderStatus =
  | { readonly kind: "pending" }
  | { readonly kind: "confirmed"; readonly confirmedAt: Date }
  | { readonly kind: "shipped"; readonly confirmedAt: Date; readonly shippedAt: Date; readonly trackingNumber: string }
  | { readonly kind: "delivered"; readonly confirmedAt: Date; readonly shippedAt: Date; readonly deliveredAt: Date }
  | { readonly kind: "cancelled"; readonly cancelledAt: Date; readonly reason: string };

/** A single line item in an order */
export interface OrderLineItem {
  readonly productId: string;
  readonly variantSku: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly currency: string;
}

/** Shipping address */
export interface ShippingAddress {
  readonly street: string;
  readonly city: string;
  readonly state: string;
  readonly postalCode: string;
  readonly country: string;
}

/** Full order data */
export interface OrderData {
  readonly id: string;
  readonly userId: string;
  readonly items: readonly OrderLineItem[];
  readonly status: OrderStatus;
  readonly shippingAddress: ShippingAddress;
  readonly createdAt: Date;
}

export class Order {
  public readonly id: string;
  public readonly userId: string;
  public readonly items: OrderLineItem[];
  public status: OrderStatus;
  public shippingAddress: ShippingAddress;
  public readonly createdAt: Date;

  constructor(id: string, userId: string, items: OrderLineItem[], address: ShippingAddress) {
    this.id = id;
    this.userId = userId;
    this.items = [...items];
    this.status = { kind: "pending" };
    this.shippingAddress = address;
    this.createdAt = new Date();
  }

  public getSubtotal(): number {
    return this.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  }

  public getTotalItems(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  public confirm(): void {
    if (this.status.kind !== "pending") {
      throw new Error(`Cannot confirm order in ${this.status.kind} status`);
    }
    this.status = { kind: "confirmed", confirmedAt: new Date() };
  }

  public ship(trackingNumber: string): void {
    if (this.status.kind !== "confirmed") {
      throw new Error(`Cannot ship order in ${this.status.kind} status`);
    }
    this.status = {
      kind: "shipped",
      confirmedAt: this.status.confirmedAt,
      shippedAt: new Date(),
      trackingNumber,
    };
  }

  public cancel(reason: string): void {
    if (this.status.kind === "delivered" || this.status.kind === "cancelled") {
      throw new Error(`Cannot cancel order in ${this.status.kind} status`);
    }
    this.status = { kind: "cancelled", cancelledAt: new Date(), reason };
  }

  public validate(): string[] {
    const errors: string[] = [];
    if (this.items.length === 0) errors.push("Order must have at least one item");
    for (const item of this.items) {
      if (item.quantity <= 0) errors.push(`Invalid quantity for ${item.variantSku}`);
      if (item.unitPrice < 0) errors.push(`Invalid price for ${item.variantSku}`);
    }
    if (!this.shippingAddress.postalCode) errors.push("Postal code is required");
    if (!this.shippingAddress.country) errors.push("Country is required");
    return errors;
  }

  public toData(): OrderData {
    return {
      id: this.id,
      userId: this.userId,
      items: [...this.items],
      status: this.status,
      shippingAddress: { ...this.shippingAddress },
      createdAt: this.createdAt,
    };
  }
}
