/**
 * Search repository with indexing, scoring, faceted search, and suggestions.
 */

/** Search document with generic content type */
export interface SearchDocument<T = Record<string, unknown>> {
  readonly id: string;
  readonly type: string;
  readonly content: T;
  readonly indexedAt: Date;
  readonly boost: number;
  readonly tags: readonly string[];
}

/** Search query with facets and filters */
export interface SearchQuery {
  readonly text: string;
  readonly types?: readonly string[];
  readonly tags?: readonly string[];
  readonly boost?: Record<string, number>;
  readonly fuzzy?: boolean;
  readonly maxResults: number;
  readonly offset: number;
  readonly facets?: readonly string[];
  readonly highlightFields?: readonly string[];
}

/** Search hit with score and highlights */
export interface SearchHit<T = Record<string, unknown>> {
  readonly document: SearchDocument<T>;
  readonly score: number;
  readonly highlights: Record<string, string[]>;
  readonly matchedFields: readonly string[];
}

/** Search result with facets */
export interface SearchResult<T = Record<string, unknown>> {
  readonly hits: readonly SearchHit<T>[];
  readonly totalHits: number;
  readonly maxScore: number;
  readonly facets: Record<string, readonly FacetBucket[]>;
  readonly took: number;
  readonly query: string;
}

/** Facet bucket */
export interface FacetBucket {
  readonly value: string;
  readonly count: number;
}

/** Search suggestion */
export interface SearchSuggestion {
  readonly text: string;
  readonly score: number;
  readonly type: "completion" | "correction" | "related";
}

/** Inverted index entry */
interface IndexEntry {
  readonly documentId: string;
  readonly field: string;
  readonly positions: readonly number[];
  readonly frequency: number;
}

export class SearchRepository {
  private readonly documents: Map<string, SearchDocument>;
  private readonly invertedIndex: Map<string, IndexEntry[]>;
  private readonly typeIndex: Map<string, Set<string>>;
  private readonly tagIndex: Map<string, Set<string>>;

  constructor() {
    this.documents = new Map();
    this.invertedIndex = new Map();
    this.typeIndex = new Map();
    this.tagIndex = new Map();
  }

  public async index(document: SearchDocument): Promise<void> {
    this.documents.set(document.id, document);
    if (!this.typeIndex.has(document.type)) {
      this.typeIndex.set(document.type, new Set());
    }
    this.typeIndex.get(document.type)!.add(document.id);
    for (const tag of document.tags) {
      if (!this.tagIndex.has(tag)) {
        this.tagIndex.set(tag, new Set());
      }
      this.tagIndex.get(tag)!.add(document.id);
    }
    this.indexContent(document);
  }

  public async search(query: SearchQuery): Promise<SearchResult> {
    const startTime: number = Date.now();
    const tokens: string[] = this.tokenize(query.text);
    const candidateIds: Set<string> = this.findCandidates(tokens, query);
    const scoredHits: SearchHit[] = [];

    for (const docId of candidateIds) {
      const doc: SearchDocument | undefined = this.documents.get(docId);
      if (!doc) continue;
      if (query.types && !query.types.includes(doc.type)) continue;
      if (query.tags && !query.tags.some((t) => doc.tags.includes(t))) continue;

      const score: number = this.calculateScore(doc, tokens, query.boost);
      const highlights: Record<string, string[]> = this.generateHighlights(doc, tokens, query.highlightFields);
      const matchedFields: string[] = Object.keys(highlights).filter((f) => highlights[f].length > 0);

      scoredHits.push({ document: doc, score, highlights, matchedFields });
    }

    scoredHits.sort((a, b) => b.score - a.score);
    const totalHits: number = scoredHits.length;
    const paginatedHits: SearchHit[] = scoredHits.slice(query.offset, query.offset + query.maxResults);
    const maxScore: number = scoredHits.length > 0 ? scoredHits[0].score : 0;
    const facets: Record<string, FacetBucket[]> = this.computeFacets(scoredHits, query.facets ?? []);

    return {
      hits: paginatedHits,
      totalHits,
      maxScore,
      facets,
      took: Date.now() - startTime,
      query: query.text,
    };
  }

  public async suggest(prefix: string, maxSuggestions: number = 5): Promise<SearchSuggestion[]> {
    const prefixLower: string = prefix.toLowerCase();
    const suggestions: Map<string, number> = new Map();

    for (const term of this.invertedIndex.keys()) {
      if (term.startsWith(prefixLower)) {
        const entries: IndexEntry[] = this.invertedIndex.get(term) ?? [];
        suggestions.set(term, entries.reduce((sum, e) => sum + e.frequency, 0));
      }
    }

    return [...suggestions.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, maxSuggestions)
      .map(([text, score]) => ({ text, score, type: "completion" as const }));
  }

  public async removeDocument(id: string): Promise<boolean> {
    const doc: SearchDocument | undefined = this.documents.get(id);
    if (!doc) return false;
    this.documents.delete(id);
    this.typeIndex.get(doc.type)?.delete(id);
    for (const tag of doc.tags) {
      this.tagIndex.get(tag)?.delete(id);
    }
    for (const [term, entries] of this.invertedIndex) {
      const filtered: IndexEntry[] = entries.filter((e) => e.documentId !== id);
      if (filtered.length === 0) {
        this.invertedIndex.delete(term);
      } else {
        this.invertedIndex.set(term, filtered);
      }
    }
    return true;
  }

  public async getDocumentCount(): Promise<number> {
    return this.documents.size;
  }

  private indexContent(document: SearchDocument): void {
    const content: Record<string, unknown> = document.content as Record<string, unknown>;
    for (const [field, value] of Object.entries(content)) {
      if (typeof value !== "string") continue;
      const tokens: string[] = this.tokenize(value);
      for (let pos = 0; pos < tokens.length; pos++) {
        const token: string = tokens[pos];
        if (!this.invertedIndex.has(token)) {
          this.invertedIndex.set(token, []);
        }
        const entries: IndexEntry[] = this.invertedIndex.get(token)!;
        const existing: IndexEntry | undefined = entries.find(
          (e) => e.documentId === document.id && e.field === field
        );
        if (existing) {
          const updated: IndexEntry = {
            ...existing,
            positions: [...existing.positions, pos],
            frequency: existing.frequency + 1,
          };
          entries[entries.indexOf(existing)] = updated;
        } else {
          entries.push({ documentId: document.id, field, positions: [pos], frequency: 1 });
        }
      }
    }
  }

  private tokenize(text: string): string[] {
    return text.toLowerCase().split(/\W+/).filter((t) => t.length > 1);
  }

  private findCandidates(tokens: string[], _query: SearchQuery): Set<string> {
    const candidates: Set<string> = new Set();
    for (const token of tokens) {
      const entries: IndexEntry[] = this.invertedIndex.get(token) ?? [];
      for (const entry of entries) {
        candidates.add(entry.documentId);
      }
    }
    return candidates;
  }

  private calculateScore(doc: SearchDocument, tokens: string[], boosts?: Record<string, number>): number {
    let score: number = 0;
    for (const token of tokens) {
      const entries: IndexEntry[] = this.invertedIndex.get(token) ?? [];
      for (const entry of entries) {
        if (entry.documentId === doc.id) {
          const fieldBoost: number = boosts?.[entry.field] ?? 1;
          score += entry.frequency * fieldBoost * doc.boost;
        }
      }
    }
    return score;
  }

  private generateHighlights(
    doc: SearchDocument,
    tokens: string[],
    fields?: readonly string[]
  ): Record<string, string[]> {
    const highlights: Record<string, string[]> = {};
    const content: Record<string, unknown> = doc.content as Record<string, unknown>;
    for (const [field, value] of Object.entries(content)) {
      if (fields && !fields.includes(field)) continue;
      if (typeof value !== "string") continue;
      highlights[field] = [];
      for (const token of tokens) {
        if (value.toLowerCase().includes(token)) {
          highlights[field].push(`<em>${token}</em>`);
        }
      }
    }
    return highlights;
  }

  private computeFacets(hits: readonly SearchHit[], facetFields: readonly string[]): Record<string, FacetBucket[]> {
    const facets: Record<string, FacetBucket[]> = {};
    for (const facetField of facetFields) {
      const counts: Map<string, number> = new Map();
      for (const hit of hits) {
        const value: unknown = (hit.document.content as Record<string, unknown>)[facetField];
        if (typeof value === "string") {
          counts.set(value, (counts.get(value) ?? 0) + 1);
        }
      }
      facets[facetField] = [...counts.entries()]
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count);
    }
    return facets;
  }
}
