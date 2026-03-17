/**
 * Invoice domain model for billing and accounting pipelines.
 */

/** Invoice line item */
export interface InvoiceLineItem {
  readonly description: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly taxRate: number;
}

/** Invoice status */
export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "void";

/** Tax breakdown */
export interface TaxBreakdown {
  readonly subtotal: number;
  readonly taxAmount: number;
  readonly total: number;
  readonly effectiveTaxRate: number;
}

/** Serialized invoice data */
export interface InvoiceData {
  readonly id: string;
  readonly customerId: string;
  readonly lineItems: readonly InvoiceLineItem[];
  readonly status: InvoiceStatus;
  readonly dueDate: Date;
  readonly issuedAt: Date;
  readonly paidAt: Date | null;
  readonly notes: string;
}

export class Invoice {
  public readonly id: string;
  public readonly customerId: string;
  public status: InvoiceStatus;
  public dueDate: Date;
  public readonly issuedAt: Date;
  public paidAt: Date | null;
  public notes: string;
  private lineItems: InvoiceLineItem[];

  constructor(id: string, customerId: string, dueDate: Date) {
    this.id = id;
    this.customerId = customerId;
    this.status = "draft";
    this.dueDate = dueDate;
    this.issuedAt = new Date();
    this.paidAt = null;
    this.notes = "";
    this.lineItems = [];
  }

  public addLineItem(item: InvoiceLineItem): void {
    if (this.status !== "draft") {
      throw new Error("Cannot modify a non-draft invoice");
    }
    this.lineItems.push(item);
  }

  public removeLineItem(index: number): void {
    if (this.status !== "draft") {
      throw new Error("Cannot modify a non-draft invoice");
    }
    if (index < 0 || index >= this.lineItems.length) {
      throw new RangeError("Line item index out of bounds");
    }
    this.lineItems.splice(index, 1);
  }

  public getLineItems(): readonly InvoiceLineItem[] {
    return [...this.lineItems];
  }

  public calculateTax(): TaxBreakdown {
    let subtotal = 0;
    let taxAmount = 0;
    for (const item of this.lineItems) {
      const lineTotal = item.quantity * item.unitPrice;
      subtotal += lineTotal;
      taxAmount += lineTotal * item.taxRate;
    }
    const total = subtotal + taxAmount;
    const effectiveTaxRate = subtotal > 0 ? taxAmount / subtotal : 0;
    return { subtotal, taxAmount, total, effectiveTaxRate };
  }

  public send(): void {
    if (this.status !== "draft") throw new Error("Can only send draft invoices");
    if (this.lineItems.length === 0) throw new Error("Cannot send empty invoice");
    this.status = "sent";
  }

  public markPaid(): void {
    if (this.status !== "sent" && this.status !== "overdue") {
      throw new Error("Can only mark sent or overdue invoices as paid");
    }
    this.status = "paid";
    this.paidAt = new Date();
  }

  public markOverdue(): void {
    if (this.status !== "sent") throw new Error("Can only mark sent invoices as overdue");
    this.status = "overdue";
  }

  public voidInvoice(): void {
    if (this.status === "paid") throw new Error("Cannot void a paid invoice");
    this.status = "void";
  }

  public isOverdue(): boolean {
    return this.status === "sent" && new Date() > this.dueDate;
  }

  public validate(): string[] {
    const errors: string[] = [];
    if (this.lineItems.length === 0) errors.push("Invoice must have at least one line item");
    for (let i = 0; i < this.lineItems.length; i++) {
      const item = this.lineItems[i];
      if (item.quantity <= 0) errors.push(`Line item ${i} has invalid quantity`);
      if (item.unitPrice < 0) errors.push(`Line item ${i} has negative price`);
      if (item.taxRate < 0 || item.taxRate > 1) errors.push(`Line item ${i} has invalid tax rate`);
    }
    return errors;
  }

  public toData(): InvoiceData {
    return {
      id: this.id,
      customerId: this.customerId,
      lineItems: [...this.lineItems],
      status: this.status,
      dueDate: this.dueDate,
      issuedAt: this.issuedAt,
      paidAt: this.paidAt,
      notes: this.notes,
    };
  }
}
