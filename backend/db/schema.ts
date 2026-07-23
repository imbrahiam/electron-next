import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export * from "./auth-schema.js";

// Migration convention: ADDITIVE ONLY. New columns must be nullable (or have
// defaults); never rename/drop until every gym-branch client has upgraded.
// Mirror any change in src-electron/db.ts (PowerSync client schema).
export const members = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});
