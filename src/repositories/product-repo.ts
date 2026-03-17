/**
 * Product repository with search, filtering, and inventory management.
 */

import type { ProductData, ProductCategory, Price } from "../models/product.js";
import type { SortCriterion } from "../types/sorting.js";
import type { OffsetPaginatedResult } from "../types/pagination.js";
import { computeOffsetMetadata } from "../types/pagination.js";
import { compareValues } from "../types/sorting.js";

/** Product search criteria */
export interface ProductSearchCriteria {
  readonly query?: string;
  readonly category?: ProductCategory;
  readonly minPrice?: number;
  readonly maxPrice?: number;
  readonly inStock?: boolean;
  readonly tags?: readonly string[];
  readonly active?: boolean;
  readonly createdAfter?: Date;
  readonly createdBefore?: Date;
}

/** Product aggregation result */
export interface ProductAggregation {
  readonly totalProducts: number;
  readonly totalVariants: number;
  readonly totalStock: number;
  readonly averagePrice: number;
  readonly categoryBreakdown: Record<ProductCategory, number>;
  readonly priceRange: { readonly min: number; readonly max: number };
}

export class ProductRepository {
  private readonly store: Map<string, ProductData>;

  constructor() {
    this.store = new Map();
  }

  public async findById(id: string): Promise<ProductData | null> {
    return this.store.get(id) ?? null;
  }

  public async search(
    criteria: ProductSearchCriteria,
    sort: readonly SortCriterion<ProductData>[],
    page: number,
    pageSize: number
  ): Promise<OffsetPaginatedResult<ProductData>> {
    let results: ProductData[] = [...this.store.values()];
    results = this.applySearchCriteria(results, criteria);
    results = this.applySorting(results, sort);
    const meta = computeOffsetMetadata(results.length, page, pageSize);
    const items: ProductData[] = results.slice(meta.startIndex, meta.endIndex);
    return {
      items,
      page,
      pageSize,
      totalItems: results.length,
      totalPages: meta.totalPages,
      hasNextPage: meta.hasNext,
      hasPreviousPage: meta.hasPrevious,
    };
  }

  public async create(product: ProductData): Promise<ProductData> {
    if (this.store.has(product.id)) {
      throw new Error(`Product with id ${product.id} already exists`);
    }
    this.store.set(product.id, product);
    return product;
  }

  public async update(id: string, partial: Partial<Omit<ProductData, "id" | "createdAt">>): Promise<ProductData> {
    const existing: ProductData | undefined = this.store.get(id);
    if (!existing) {
      throw new Error(`Product with id ${id} not found`);
    }
    const updated: ProductData = {
      ...existing,
      name: partial.name ?? existing.name,
      description: partial.description ?? existing.description,
      category: partial.category ?? existing.category,
      variants: partial.variants ?? existing.variants,
      tags: partial.tags ?? existing.tags,
      active: partial.active ?? existing.active,
    };
    this.store.set(id, updated);
    return updated;
  }

  public async delete(id: string): Promise<boolean> {
    return this.store.delete(id);
  }

  public async aggregate(criteria?: ProductSearchCriteria): Promise<ProductAggregation> {
    let products: ProductData[] = [...this.store.values()];
    if (criteria) {
      products = this.applySearchCriteria(products, criteria);
    }
    const categoryBreakdown: Record<string, number> = {} as Record<ProductCategory, number>;
    let totalVariants: number = 0;
    let totalStock: number = 0;
    let minPrice: number = Infinity;
    let maxPrice: number = -Infinity;
    let priceSum: number = 0;
    let priceCount: number = 0;

    for (const product of products) {
      categoryBreakdown[product.category] = (categoryBreakdown[product.category] ?? 0) + 1;
      totalVariants += product.variants.length;
      for (const variant of product.variants) {
        totalStock += variant.stock;
        priceSum += variant.price.amount;
        priceCount++;
        if (variant.price.amount < minPrice) minPrice = variant.price.amount;
        if (variant.price.amount > maxPrice) maxPrice = variant.price.amount;
      }
    }

    return {
      totalProducts: products.length,
      totalVariants,
      totalStock,
      averagePrice: priceCount > 0 ? priceSum / priceCount : 0,
      categoryBreakdown: categoryBreakdown as Record<ProductCategory, number>,
      priceRange: { min: minPrice === Infinity ? 0 : minPrice, max: maxPrice === -Infinity ? 0 : maxPrice },
    };
  }

  public async findByCategory(category: ProductCategory): Promise<ProductData[]> {
    return [...this.store.values()].filter((p: ProductData) => p.category === category);
  }

  public async findByTags(tags: readonly string[]): Promise<ProductData[]> {
    return [...this.store.values()].filter((p: ProductData) =>
      tags.some((tag: string) => p.tags.includes(tag))
    );
  }

  public async getLowestPriceMap(): Promise<Map<string, Price>> {
    const result: Map<string, Price> = new Map();
    for (const product of this.store.values()) {
      if (product.variants.length > 0) {
        const lowest: Price = product.variants.reduce(
          (min, v) => (v.price.amount < min.amount ? v.price : min),
          product.variants[0].price
        );
        result.set(product.id, lowest);
      }
    }
    return result;
  }

  private applySearchCriteria(products: ProductData[], criteria: ProductSearchCriteria): ProductData[] {
    return products.filter((p: ProductData): boolean => {
      if (criteria.query) {
        const q: string = criteria.query.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) return false;
      }
      if (criteria.category && p.category !== criteria.category) return false;
      if (criteria.active !== undefined && p.active !== criteria.active) return false;
      if (criteria.tags && !criteria.tags.some((t: string) => p.tags.includes(t))) return false;
      if (criteria.createdAfter && p.createdAt < criteria.createdAfter) return false;
      if (criteria.createdBefore && p.createdAt > criteria.createdBefore) return false;
      if (criteria.minPrice !== undefined || criteria.maxPrice !== undefined) {
        const prices: number[] = p.variants.map((v) => v.price.amount);
        if (prices.length === 0) return false;
        const minP: number = Math.min(...prices);
        if (criteria.minPrice !== undefined && minP < criteria.minPrice) return false;
        if (criteria.maxPrice !== undefined && Math.max(...prices) > criteria.maxPrice) return false;
      }
      if (criteria.inStock !== undefined) {
        const totalStock: number = p.variants.reduce((s, v) => s + v.stock, 0);
        if (criteria.inStock && totalStock <= 0) return false;
        if (!criteria.inStock && totalStock > 0) return false;
      }
      return true;
    });
  }

  private applySorting(products: ProductData[], sort: readonly SortCriterion<ProductData>[]): ProductData[] {
    if (sort.length === 0) return products;
    return [...products].sort((a: ProductData, b: ProductData): number => {
      for (const criterion of sort) {
        const aVal: unknown = a[criterion.field as keyof ProductData];
        const bVal: unknown = b[criterion.field as keyof ProductData];
        const result: number = compareValues(aVal, bVal, criterion.direction, criterion.nulls);
        if (result !== 0) return result;
      }
      return 0;
    });
  }
}
