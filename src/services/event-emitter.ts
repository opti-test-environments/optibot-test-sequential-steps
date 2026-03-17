/**
 * Type-safe event emitter service for pipeline event handling.
 */

/** Event handler function type */
export type EventHandler<T = unknown> = (data: T) => void | Promise<void>;

/** Event subscription with metadata */
export interface EventSubscription {
  readonly id: string;
  readonly event: string;
  readonly once: boolean;
  unsubscribe(): void;
}

/** Event map type for type-safe events */
export type EventMap = Record<string, unknown>;

/** Event emitter options */
export interface EmitterOptions {
  readonly maxListeners?: number;
  readonly captureRejections?: boolean;
}

export class TypedEventEmitter<TEvents extends EventMap> {
  private handlers: Map<string, Array<{ id: string; handler: EventHandler; once: boolean }>>;
  private readonly options: EmitterOptions;
  private nextId: number;
  private eventHistory: Array<{ event: string; timestamp: number; data: unknown }>;
  private readonly maxHistorySize: number;

  constructor(options: EmitterOptions = {}) {
    this.handlers = new Map();
    this.options = options;
    this.nextId = 1;
    this.eventHistory = [];
    this.maxHistorySize = 1000;
  }

  public on<K extends string & keyof TEvents>(
    event: K,
    handler: EventHandler<TEvents[K]>
  ): EventSubscription {
    return this.addHandler(event, handler as EventHandler, false);
  }

  public once<K extends string & keyof TEvents>(
    event: K,
    handler: EventHandler<TEvents[K]>
  ): EventSubscription {
    return this.addHandler(event, handler as EventHandler, true);
  }

  public async emit<K extends string & keyof TEvents>(event: K, data: TEvents[K]): Promise<void> {
    this.recordEvent(event, data);
    const eventHandlers = this.handlers.get(event);
    if (!eventHandlers) return;

    const toRemove: string[] = [];
    for (const entry of eventHandlers) {
      try {
        await entry.handler(data);
      } catch (err) {
        if (this.options.captureRejections) {
          console.error(`Error in event handler for "${event}":`, err);
        } else {
          throw err;
        }
      }
      if (entry.once) {
        toRemove.push(entry.id);
      }
    }

    if (toRemove.length > 0) {
      const filtered = eventHandlers.filter((h) => !toRemove.includes(h.id));
      this.handlers.set(event, filtered);
    }
  }

  public off<K extends string & keyof TEvents>(event: K, handlerId: string): boolean {
    const eventHandlers = this.handlers.get(event);
    if (!eventHandlers) return false;
    const index = eventHandlers.findIndex((h) => h.id === handlerId);
    if (index === -1) return false;
    eventHandlers.splice(index, 1);
    return true;
  }

  public removeAllListeners<K extends string & keyof TEvents>(event?: K): void {
    if (event) {
      this.handlers.delete(event);
    } else {
      this.handlers.clear();
    }
  }

  public listenerCount<K extends string & keyof TEvents>(event: K): number {
    return this.handlers.get(event)?.length ?? 0;
  }

  public eventNames(): string[] {
    return [...this.handlers.keys()];
  }

  public getHistory(limit?: number): Array<{ event: string; timestamp: number; data: unknown }> {
    const history = [...this.eventHistory];
    return limit ? history.slice(-limit) : history;
  }

  public clearHistory(): void {
    this.eventHistory = [];
  }

  private addHandler(event: string, handler: EventHandler, once: boolean): EventSubscription {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    const handlers = this.handlers.get(event)!;
    if (this.options.maxListeners && handlers.length >= this.options.maxListeners) {
      throw new Error(`Max listeners (${this.options.maxListeners}) exceeded for event "${event}"`);
    }
    const id = `sub_${this.nextId++}`;
    handlers.push({ id, handler, once });
    return {
      id,
      event,
      once,
      unsubscribe: () => this.off(event as string & keyof TEvents, id),
    };
  }

  private recordEvent(event: string, data: unknown): void {
    this.eventHistory.push({ event, timestamp: Date.now(), data });
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory = this.eventHistory.slice(-this.maxHistorySize);
    }
  }
}
