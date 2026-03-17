/**
 * Database type definitions with query builders and connection types.
 */

/** Supported database dialects */
export type DatabaseDialect = "postgres" | "mysql" | "sqlite" | "mssql";

/** Transaction isolation levels */
export type IsolationLevel = "read_uncommitted" | "read_committed" | "repeatable_read" | "serializable";

/** Column data types */
export type ColumnType = "string" | "integer" | "float" | "boolean" | "date" | "timestamp" | "json" | "blob" | "uuid";

/** Column definition */
export interface ColumnDefinition {
  readonly name: string;
  readonly type: ColumnType;
  readonly nullable: boolean;
  readonly primaryKey: boolean;
  readonly unique: boolean;
  readonly defaultValue?: unknown;
  readonly references?: ForeignKeyReference;
}

/** Foreign key reference */
export interface ForeignKeyReference {
  readonly table: string;
  readonly column: string;
  readonly onDelete: "cascade" | "set_null" | "restrict" | "no_action";
  readonly onUpdate: "cascade" | "set_null" | "restrict" | "no_action";
}

/** Table schema definition */
export interface TableSchema {
  readonly name: string;
  readonly columns: readonly ColumnDefinition[];
  readonly indexes: readonly IndexDefinition[];
  readonly timestamps: boolean;
}

/** Index definition */
export interface IndexDefinition {
  readonly name: string;
  readonly columns: readonly string[];
  readonly unique: boolean;
  readonly type: "btree" | "hash" | "gin" | "gist";
}

/** Connection pool configuration */
export interface ConnectionPoolConfig {
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly username: string;
  readonly password: string;
  readonly dialect: DatabaseDialect;
  readonly pool: {
    readonly min: number;
    readonly max: number;
    readonly acquireTimeout: number;
    readonly idleTimeout: number;
    readonly reapInterval: number;
  };
  readonly ssl?: {
    readonly enabled: boolean;
    readonly rejectUnauthorized: boolean;
    readonly ca?: string;
  };
}

/** Query result with metadata */
export interface QueryResult<T = Record<string, unknown>> {
  readonly rows: readonly T[];
  readonly rowCount: number;
  readonly duration: number;
  readonly command: string;
}

/** Where clause operators */
export type WhereOperator = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike" | "in" | "not_in" | "is_null" | "is_not_null" | "between";

/** Type-safe where clause */
export type WhereClause<T> = {
  readonly [K in keyof T]?: T[K] | WhereCondition<T[K]>;
};

/** Where condition with operator */
export interface WhereCondition<T = unknown> {
  readonly operator: WhereOperator;
  readonly value: T | readonly T[] | null;
}

/** Order by specification */
export type OrderBy<T> = {
  readonly column: keyof T & string;
  readonly direction: "asc" | "desc";
  readonly nulls?: "first" | "last";
};

/** Select fields from entity */
export type SelectFields<T> = ReadonlyArray<keyof T & string>;

/** Join specification */
export interface JoinClause {
  readonly type: "inner" | "left" | "right" | "full";
  readonly table: string;
  readonly alias?: string;
  readonly on: {
    readonly left: string;
    readonly right: string;
  };
}

/** Query builder state */
export interface QueryBuilderState<T = Record<string, unknown>> {
  readonly table: string;
  readonly select: SelectFields<T> | ["*"];
  readonly where: WhereClause<T>;
  readonly orderBy: readonly OrderBy<T>[];
  readonly joins: readonly JoinClause[];
  readonly limit?: number;
  readonly offset?: number;
  readonly groupBy?: readonly (keyof T & string)[];
  readonly having?: WhereClause<T>;
}

/** Migration definition */
export interface MigrationDefinition {
  readonly version: number;
  readonly name: string;
  readonly timestamp: Date;
  readonly up: () => Promise<void>;
  readonly down: () => Promise<void>;
}

/** Database transaction context */
export interface TransactionContext {
  readonly id: string;
  readonly isolationLevel: IsolationLevel;
  readonly startedAt: Date;
  readonly queries: number;
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

/** Type mapping from column types to TypeScript types */
export type ColumnTypeMap = {
  readonly string: string;
  readonly integer: number;
  readonly float: number;
  readonly boolean: boolean;
  readonly date: Date;
  readonly timestamp: Date;
  readonly json: Record<string, unknown>;
  readonly blob: Buffer;
  readonly uuid: string;
};

/** Infer TypeScript type from column definition */
export type InferColumnType<C extends ColumnDefinition> = C["nullable"] extends true
  ? ColumnTypeMap[C["type"]] | null
  : ColumnTypeMap[C["type"]];

/** Infer row type from table schema */
export type InferRowType<S extends TableSchema> = {
  readonly [C in S["columns"][number] as C["name"]]: InferColumnType<C>;
};
