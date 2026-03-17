/**
 * Configuration model with type-safe access and validation.
 */

/** Supported config value types */
export type ConfigValue = string | number | boolean | null | ConfigValue[] | { [key: string]: ConfigValue };

/** Config source priority */
export type ConfigSource = "default" | "file" | "env" | "runtime";

/** A single config entry with metadata */
export interface ConfigEntry {
  readonly key: string;
  readonly value: ConfigValue;
  readonly source: ConfigSource;
  readonly updatedAt: Date;
}

/** Type-safe config schema definition */
export type ConfigSchema<T extends Record<string, ConfigValue>> = {
  readonly [K in keyof T]: {
    readonly type: string;
    readonly required: boolean;
    readonly defaultValue?: T[K];
    readonly validator?: (value: unknown) => boolean;
  };
};

/** Config change event */
export interface ConfigChangeEvent {
  readonly key: string;
  readonly oldValue: ConfigValue;
  readonly newValue: ConfigValue;
  readonly source: ConfigSource;
  readonly timestamp: Date;
}

export class ConfigManager<T extends Record<string, ConfigValue> = Record<string, ConfigValue>> {
  private entries: Map<string, ConfigEntry>;
  private changeHistory: ConfigChangeEvent[];
  private schema: ConfigSchema<T> | null;

  constructor(schema?: ConfigSchema<T>) {
    this.entries = new Map();
    this.changeHistory = [];
    this.schema = schema ?? null;
  }

  public set<K extends string & keyof T>(key: K, value: T[K], source: ConfigSource = "runtime"): void {
    if (this.schema && key in this.schema) {
      const schemaDef = this.schema[key];
      if (schemaDef.validator && !schemaDef.validator(value)) {
        throw new Error(`Validation failed for config key "${key}"`);
      }
    }
    const existing = this.entries.get(key);
    if (existing) {
      this.changeHistory.push({
        key,
        oldValue: existing.value,
        newValue: value as ConfigValue,
        source,
        timestamp: new Date(),
      });
    }
    this.entries.set(key, { key, value: value as ConfigValue, source, updatedAt: new Date() });
  }

  public get<K extends string & keyof T>(key: K): T[K] | undefined {
    const entry = this.entries.get(key);
    if (entry) return entry.value as T[K];
    if (this.schema && key in this.schema) {
      return this.schema[key].defaultValue;
    }
    return undefined;
  }

  public getRequired<K extends string & keyof T>(key: K): T[K] {
    const value = this.get(key);
    if (value === undefined) {
      throw new Error(`Required config key "${key}" is not set`);
    }
    return value;
  }

  public has(key: string): boolean {
    return this.entries.has(key);
  }

  public delete(key: string): boolean {
    return this.entries.delete(key);
  }

  public getAll(): Record<string, ConfigValue> {
    const result: Record<string, ConfigValue> = {};
    for (const [key, entry] of this.entries) {
      result[key] = entry.value;
    }
    return result;
  }

  public getChangeHistory(): readonly ConfigChangeEvent[] {
    return [...this.changeHistory];
  }

  public validate(): string[] {
    const errors: string[] = [];
    if (!this.schema) return errors;
    for (const key of Object.keys(this.schema) as Array<string & keyof T>) {
      const schemaDef = this.schema[key];
      if (schemaDef.required && !this.has(key) && schemaDef.defaultValue === undefined) {
        errors.push(`Required config key "${key}" is missing`);
      }
    }
    return errors;
  }

  public merge(other: ConfigManager<T>, source: ConfigSource = "runtime"): void {
    const otherAll = other.getAll();
    for (const [key, value] of Object.entries(otherAll)) {
      this.set(key as string & keyof T, value as T[string & keyof T], source);
    }
  }

  public size(): number {
    return this.entries.size;
  }

  public keys(): string[] {
    return [...this.entries.keys()];
  }
}
