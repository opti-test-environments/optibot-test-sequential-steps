/**
 * User domain model with validation and role-based access.
 */

/** User roles as a discriminated union */
export type UserRole = "admin" | "editor" | "viewer" | "guest";

/** User status */
export type UserStatus = "active" | "inactive" | "suspended" | "pending";

/** User profile interface */
export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: UserRole;
  readonly status: UserStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly metadata: Record<string, unknown>;
}

/** Input for creating a new user */
export interface CreateUserInput {
  readonly email: string;
  readonly displayName: string;
  readonly role?: UserRole;
  readonly metadata?: Record<string, unknown>;
}

/** Permissions map based on role */
export type PermissionMap = {
  readonly [K in UserRole]: readonly string[];
};

const DEFAULT_PERMISSIONS: PermissionMap = {
  admin: ["read", "write", "delete", "manage_users", "view_audit"],
  editor: ["read", "write"],
  viewer: ["read"],
  guest: ["read"],
};

export class User {
  public readonly id: string;
  public email: string;
  public displayName: string;
  public role: UserRole;
  public status: UserStatus;
  public readonly createdAt: Date;
  public updatedAt: Date;
  public metadata: Record<string, unknown>;

  constructor(input: CreateUserInput, id: string) {
    this.id = id;
    this.email = input.email;
    this.displayName = input.displayName;
    this.role = input.role ?? "viewer";
    this.status = "pending";
    this.createdAt = new Date();
    this.updatedAt = new Date();
    this.metadata = input.metadata ?? {};
  }

  public getPermissions(): readonly string[] {
    return DEFAULT_PERMISSIONS[this.role];
  }

  public hasPermission(permission: string): boolean {
    return this.getPermissions().includes(permission);
  }

  public activate(): void {
    if (this.status === "suspended") {
      throw new Error("Cannot activate a suspended user");
    }
    this.status = "active";
    this.updatedAt = new Date();
  }

  public suspend(reason: string): void {
    this.status = "suspended";
    this.metadata["suspendReason"] = reason;
    this.updatedAt = new Date();
  }

  public toProfile(): UserProfile {
    return {
      id: this.id,
      email: this.email,
      displayName: this.displayName,
      role: this.role,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      metadata: { ...this.metadata },
    };
  }

  public validate(): string[] {
    const errors: string[] = [];
    if (!this.email.includes("@")) errors.push("Invalid email format");
    if (this.displayName.trim().length === 0) errors.push("Display name is required");
    if (this.displayName.length > 100) errors.push("Display name too long");
    return errors;
  }
}
