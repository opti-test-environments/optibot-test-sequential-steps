/**
 * Configuration repository with versioning, namespaces, and diff tracking.
 */

import type { ConfigValue, ConfigSource, ConfigEntry, ConfigChangeEvent } from "../models/config.js";

/** Config namespace */
export interface ConfigNamespace {
  readonly name: string;
  readonly description: string;
  readonly entries: readonly ConfigEntry[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/** Config version snapshot */
export interface ConfigVersion {
  readonly version: number;
  readonly snapshot: Record<string, ConfigValue>;
  readonly createdAt: Date;
  readonly createdBy: string;
  readonly description: string;
}

/** Config diff between versions */
export interface ConfigDiff {
  readonly fromVersion: number;
  readonly toVersion: number;
  readonly added: readonly { readonly key: string; readonly value: ConfigValue }[];
  readonly removed: readonly { readonly key: string; readonly value: ConfigValue }[];
  readonly changed: readonly { readonly key: string; readonly oldValue: ConfigValue; readonly newValue: ConfigValue }[];
}

/** Config search result */
export interface ConfigSearchResult {
  readonly key: string;
  readonly value: ConfigValue;
  readonly namespace: string;
  readonly source: ConfigSource;
  readonly updatedAt: Date;
}

export class ConfigRepository {
  private readonly namespaces: Map<string, Map<string, ConfigEntry>>;
  private readonly versions: ConfigVersion[];
  private readonly changeLog: ConfigChangeEvent[];
  private currentVersion: number;

  constructor() {
    this.namespaces = new Map();
    this.versions = [];
    this.changeLog = [];
    this.currentVersion = 0;
  }

  public async getEntry(namespace: string, key: string): Promise<ConfigEntry | null> {
    const ns: Map<string, ConfigEntry> | undefined = this.namespaces.get(namespace);
    if (!ns) return null;
    return ns.get(key) ?? null;
  }

  public async setEntry(namespace: string, key: string, value: ConfigValue, source: ConfigSource): Promise<ConfigEntry> {
    if (!this.namespaces.has(namespace)) {
      this.namespaces.set(namespace, new Map());
    }
    const ns: Map<string, ConfigEntry> = this.namespaces.get(namespace)!;
    const existing: ConfigEntry | undefined = ns.get(key);
    const entry: ConfigEntry = { key, value, source, updatedAt: new Date() };
    ns.set(key, entry);

    if (existing) {
      this.changeLog.push({
        key: `${namespace}.${key}`,
        oldValue: existing.value,
        newValue: value,
        source,
        timestamp: new Date(),
      });
    }
    return entry;
  }

  public async deleteEntry(namespace: string, key: string): Promise<boolean> {
    const ns: Map<string, ConfigEntry> | undefined = this.namespaces.get(namespace);
    if (!ns) return false;
    return ns.delete(key);
  }

  public async getNamespace(namespace: string): Promise<ConfigNamespace | null> {
    const ns: Map<string, ConfigEntry> | undefined = this.namespaces.get(namespace);
    if (!ns) return null;
    const entries: ConfigEntry[] = [...ns.values()];
    const updatedAt: Date = entries.reduce(
      (latest: Date, e: ConfigEntry) => (e.updatedAt > latest ? e.updatedAt : latest),
      new Date(0)
    );
    return {
      name: namespace,
      description: `Configuration namespace: ${namespace}`,
      entries,
      createdAt: entries.length > 0 ? entries[0].updatedAt : new Date(),
      updatedAt,
    };
  }

  public async listNamespaces(): Promise<string[]> {
    return [...this.namespaces.keys()];
  }

  public async createVersion(createdBy: string, description: string): Promise<ConfigVersion> {
    this.currentVersion++;
    const snapshot: Record<string, ConfigValue> = {};
    for (const [ns, entries] of this.namespaces) {
      for (const [key, entry] of entries) {
        snapshot[`${ns}.${key}`] = entry.value;
      }
    }
    const version: ConfigVersion = {
      version: this.currentVersion,
      snapshot,
      createdAt: new Date(),
      createdBy,
      description,
    };
    this.versions.push(version);
    return version;
  }

  public async getVersion(version: number): Promise<ConfigVersion | null> {
    return this.versions.find((v) => v.version === version) ?? null;
  }

  public async diffVersions(fromVersion: number, toVersion: number): Promise<ConfigDiff> {
    const from: ConfigVersion | undefined = this.versions.find((v) => v.version === fromVersion);
    const to: ConfigVersion | undefined = this.versions.find((v) => v.version === toVersion);
    if (!from || !to) {
      throw new Error(`Version ${!from ? fromVersion : toVersion} not found`);
    }
    const added: Array<{ key: string; value: ConfigValue }> = [];
    const removed: Array<{ key: string; value: ConfigValue }> = [];
    const changed: Array<{ key: string; oldValue: ConfigValue; newValue: ConfigValue }> = [];
    const fromKeys: Set<string> = new Set(Object.keys(from.snapshot));
    const toKeys: Set<string> = new Set(Object.keys(to.snapshot));

    for (const key of toKeys) {
      if (!fromKeys.has(key)) {
        added.push({ key, value: to.snapshot[key] });
      } else if (JSON.stringify(from.snapshot[key]) !== JSON.stringify(to.snapshot[key])) {
        changed.push({ key, oldValue: from.snapshot[key], newValue: to.snapshot[key] });
      }
    }
    for (const key of fromKeys) {
      if (!toKeys.has(key)) {
        removed.push({ key, value: from.snapshot[key] });
      }
    }
    return { fromVersion, toVersion, added, removed, changed };
  }

  public async search(query: string): Promise<ConfigSearchResult[]> {
    const results: ConfigSearchResult[] = [];
    const queryLower: string = query.toLowerCase();
    for (const [namespace, entries] of this.namespaces) {
      for (const [key, entry] of entries) {
        const keyMatches: boolean = key.toLowerCase().includes(queryLower);
        const valueMatches: boolean = String(entry.value).toLowerCase().includes(queryLower);
        if (keyMatches || valueMatches) {
          results.push({
            key,
            value: entry.value,
            namespace,
            source: entry.source,
            updatedAt: entry.updatedAt,
          });
        }
      }
    }
    return results;
  }

  public async getChangeLog(limit?: number): Promise<readonly ConfigChangeEvent[]> {
    const sorted: ConfigChangeEvent[] = [...this.changeLog].sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
    return limit ? sorted.slice(0, limit) : sorted;
  }

  public async rollbackToVersion(version: number): Promise<void> {
    const target: ConfigVersion | undefined = this.versions.find((v) => v.version === version);
    if (!target) throw new Error(`Version ${version} not found`);
    this.namespaces.clear();
    for (const [fullKey, value] of Object.entries(target.snapshot)) {
      const dotIndex: number = fullKey.indexOf(".");
      const ns: string = fullKey.substring(0, dotIndex);
      const key: string = fullKey.substring(dotIndex + 1);
      await this.setEntry(ns, key, value, "runtime");
    }
  }
}
