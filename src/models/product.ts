/**
 * Product domain model for catalog management.
 */

/** Product category enumeration */
export type ProductCategory = "electronics" | "clothing" | "food" | "books" | "services" | "other";

/** Price with currency */
export interface Price {
  readonly amount: number;
  readonly currency: string;
}

/** Product variant (e.g., size, color) */
export interface ProductVariant {
  readonly sku: string;
  readonly name: string;
  readonly price: Price;
  readonly stock: number;
  readonly attributes: Record<string, string>;
}

/** Full product interface */
export interface ProductData {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: ProductCategory;
  readonly variants: readonly ProductVariant[];
  readonly tags: readonly string[];
  readonly active: boolean;
  readonly createdAt: Date;
}

/** Input for creating a product */
export interface CreateProductInput {
  readonly name: string;
  readonly description: string;
  readonly category: ProductCategory;
  readonly tags?: readonly string[];
}

export class Product {
  public readonly id: string;
  public name: string;
  public description: string;
  public category: ProductCategory;
  public tags: string[];
  public active: boolean;
  public readonly createdAt: Date;
  private variants: ProductVariant[];

  constructor(input: CreateProductInput, id: string) {
    this.id = id;
    this.name = input.name;
    this.description = input.description;
    this.category = input.category;
    this.tags = input.tags ? [...input.tags] : [];
    this.active = true;
    this.createdAt = new Date();
    this.variants = [];
  }

  public addVariant(variant: ProductVariant): void {
    const existing = this.variants.find((v) => v.sku === variant.sku);
    if (existing) throw new Error(`Variant with SKU ${variant.sku} already exists`);
    this.variants.push(variant);
  }

  public removeVariant(sku: string): boolean {
    const index = this.variants.findIndex((v) => v.sku === sku);
    if (index === -1) return false;
    this.variants.splice(index, 1);
    return true;
  }

  public getVariants(): readonly ProductVariant[] {
    return [...this.variants];
  }

  public getTotalStock(): number {
    return this.variants.reduce((sum, v) => sum + v.stock, 0);
  }

  public getLowestPrice(): Price | null {
    if (this.variants.length === 0) return null;
    return this.variants.reduce((lowest, v) =>
      v.price.amount < lowest.price.amount ? v : lowest
    ).price;
  }

  public validate(): string[] {
    const errors: string[] = [];
    if (this.name.trim().length === 0) errors.push("Product name is required");
    if (this.name.length > 200) errors.push("Product name too long");
    if (this.description.length > 5000) errors.push("Description too long");
    for (const variant of this.variants) {
      if (variant.price.amount < 0) errors.push(`Variant ${variant.sku} has negative price`);
      if (variant.stock < 0) errors.push(`Variant ${variant.sku} has negative stock`);
    }
    return errors;
  }

  public toData(): ProductData {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      category: this.category,
      variants: [...this.variants],
      tags: [...this.tags],
      active: this.active,
      createdAt: this.createdAt,
    };
  }
}
