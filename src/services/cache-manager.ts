/**
 * In-memory cache manager with TTL, eviction policies, and statistics.
 */

/** Cache entry with metadata */
interface CacheEntry<T> {
  value: T;
  createdAt: number;
  lastAccessedAt: number;
  accessCount: number;
  ttl: number;
}

/** Cache statistics */
export interface CacheStats {
  readonly hits: number;
  readonly misses: number;
  readonly evictions: number;
  readonly size: number;
  readonly hitRate: number;
}

/** Eviction policy */
export type EvictionPolicy = "lru" | "lfu" | "fifo";

/** Cache options */
export interface CacheOptions {
  readonly maxSize: number;
  readonly defaultTtl: number;
  readonly evictionPolicy: EvictionPolicy;
  readonly onEvict?: (key: string, value: unknown) => void;
}

export class CacheManager<T = unknown> {
  private readonly cache: Map<string, CacheEntry<T>>;
  private readonly options: CacheOptions;
  private hits: number;
  private misses: number;
  private evictions: number;

  constructor(options: CacheOptions) {
    this.cache = new Map();
    this.options = options;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  public get(key: string): T | undefined {
    const entry = this.cache.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      this.misses++;
      return undefined;
    }
    entry.lastAccessedAt = Date.now();
    entry.accessCount++;
    this.hits++;
    return entry.value;
  }

  public set(key: string, value: T, ttl?: number): void {
    if (this.cache.size >= this.options.maxSize && !this.cache.has(key)) {
      this.evict();
    }
    const now = Date.now();
    this.cache.set(key, {
      value,
      createdAt: now,
      lastAccessedAt: now,
      accessCount: 0,
      ttl: ttl ?? this.options.defaultTtl,
    });
  }

  public has(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (this.isExpired(entry)) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  public delete(key: string): boolean {
    return this.cache.delete(key);
  }

  public clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  public size(): number {
    return this.cache.size;
  }

  public getStats(): CacheStats {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      size: this.cache.size,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }

  public keys(): string[] {
    return [...this.cache.keys()];
  }

  public prune(): number {
    let pruned = 0;
    for (const [key, entry] of this.cache) {
      if (this.isExpired(entry)) {
        this.cache.delete(key);
        pruned++;
      }
    }
    return pruned;
  }

  public getOrSet(key: string, factory: () => T, ttl?: number): T {
    const existing = this.get(key);
    if (existing !== undefined) return existing;
    const value = factory();
    this.set(key, value, ttl);
    return value;
  }

  private isExpired(entry: CacheEntry<T>): boolean {
    if (entry.ttl <= 0) return false;
    return Date.now() - entry.createdAt > entry.ttl;
  }

  private evict(): void {
    let keyToEvict: string | null = null;

    switch (this.options.evictionPolicy) {
      case "lru": {
        let oldest = Infinity;
        for (const [key, entry] of this.cache) {
          if (entry.lastAccessedAt < oldest) {
            oldest = entry.lastAccessedAt;
            keyToEvict = key;
          }
        }
        break;
      }
      case "lfu": {
        let leastFrequent = Infinity;
        for (const [key, entry] of this.cache) {
          if (entry.accessCount < leastFrequent) {
            leastFrequent = entry.accessCount;
            keyToEvict = key;
          }
        }
        break;
      }
      case "fifo": {
        keyToEvict = this.cache.keys().next().value ?? null;
        break;
      }
    }

    if (keyToEvict) {
      const entry = this.cache.get(keyToEvict);
      this.cache.delete(keyToEvict);
      this.evictions++;
      if (entry) {
        this.options.onEvict?.(keyToEvict, entry.value);
      }
    }
  }
}
