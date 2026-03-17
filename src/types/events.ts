/**
 * Event system type definitions with discriminated unions and mapped types.
 */

/** Base event interface */
export interface BaseEvent {
  readonly eventId: string;
  readonly timestamp: Date;
  readonly source: string;
  readonly version: number;
  readonly correlationId: string;
}

/** User-related events */
export interface UserCreatedEvent extends BaseEvent {
  readonly type: "user.created";
  readonly payload: {
    readonly userId: string;
    readonly email: string;
    readonly role: string;
  };
}

export interface UserUpdatedEvent extends BaseEvent {
  readonly type: "user.updated";
  readonly payload: {
    readonly userId: string;
    readonly changes: ReadonlyArray<{ readonly field: string; readonly oldValue: unknown; readonly newValue: unknown }>;
  };
}

export interface UserDeletedEvent extends BaseEvent {
  readonly type: "user.deleted";
  readonly payload: {
    readonly userId: string;
    readonly reason: string;
    readonly softDelete: boolean;
  };
}

/** Order-related events */
export interface OrderCreatedEvent extends BaseEvent {
  readonly type: "order.created";
  readonly payload: {
    readonly orderId: string;
    readonly userId: string;
    readonly totalAmount: number;
    readonly itemCount: number;
  };
}

export interface OrderShippedEvent extends BaseEvent {
  readonly type: "order.shipped";
  readonly payload: {
    readonly orderId: string;
    readonly trackingNumber: string;
    readonly carrier: string;
    readonly estimatedDelivery: Date;
  };
}

export interface OrderCancelledEvent extends BaseEvent {
  readonly type: "order.cancelled";
  readonly payload: {
    readonly orderId: string;
    readonly reason: string;
    readonly refundAmount: number;
  };
}

/** Payment-related events */
export interface PaymentProcessedEvent extends BaseEvent {
  readonly type: "payment.processed";
  readonly payload: {
    readonly paymentId: string;
    readonly orderId: string;
    readonly amount: number;
    readonly currency: string;
    readonly method: string;
  };
}

export interface PaymentFailedEvent extends BaseEvent {
  readonly type: "payment.failed";
  readonly payload: {
    readonly paymentId: string;
    readonly orderId: string;
    readonly errorCode: string;
    readonly errorMessage: string;
    readonly retryable: boolean;
  };
}

/** System events */
export interface SystemHealthEvent extends BaseEvent {
  readonly type: "system.health";
  readonly payload: {
    readonly service: string;
    readonly status: "healthy" | "degraded" | "unhealthy";
    readonly metrics: Record<string, number>;
    readonly uptime: number;
  };
}

export interface SystemErrorEvent extends BaseEvent {
  readonly type: "system.error";
  readonly payload: {
    readonly service: string;
    readonly errorType: string;
    readonly message: string;
    readonly stack?: string;
    readonly context: Record<string, unknown>;
  };
}

/** Discriminated union of all domain events */
export type DomainEvent =
  | UserCreatedEvent
  | UserUpdatedEvent
  | UserDeletedEvent
  | OrderCreatedEvent
  | OrderShippedEvent
  | OrderCancelledEvent
  | PaymentProcessedEvent
  | PaymentFailedEvent
  | SystemHealthEvent
  | SystemErrorEvent;

/** Extract event type string literals */
export type EventType = DomainEvent["type"];

/** Extract payload type for a given event type */
export type EventPayload<T extends EventType> = Extract<DomainEvent, { readonly type: T }>["payload"];

/** Event handler type for specific events */
export type EventHandlerFn<T extends EventType> = (event: Extract<DomainEvent, { readonly type: T }>) => Promise<void>;

/** Event handler registry mapping event types to handlers */
export type EventHandlerRegistry = {
  readonly [K in EventType]?: ReadonlyArray<EventHandlerFn<K>>;
};

/** Event subscription options */
export interface EventSubscriptionOptions {
  readonly maxRetries: number;
  readonly retryDelay: number;
  readonly timeout: number;
  readonly deadLetterQueue: boolean;
  readonly filter?: (event: DomainEvent) => boolean;
}

/** Event store entry for persistence */
export interface EventStoreEntry {
  readonly sequenceNumber: number;
  readonly event: DomainEvent;
  readonly storedAt: Date;
  readonly aggregateId: string;
  readonly aggregateType: string;
}

/** Snapshot of aggregate state for event sourcing */
export interface AggregateSnapshot<T = unknown> {
  readonly aggregateId: string;
  readonly aggregateType: string;
  readonly version: number;
  readonly state: T;
  readonly snapshotAt: Date;
}

/** Event replay options */
export interface ReplayOptions {
  readonly fromSequence?: number;
  readonly toSequence?: number;
  readonly eventTypes?: readonly EventType[];
  readonly aggregateId?: string;
  readonly batchSize: number;
}

/** Dead letter entry for failed events */
export interface DeadLetterEntry {
  readonly event: DomainEvent;
  readonly error: string;
  readonly failedAt: Date;
  readonly attempts: number;
  readonly lastAttemptAt: Date;
  readonly handlerName: string;
}
