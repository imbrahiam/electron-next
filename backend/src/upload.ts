import type { PoolClient } from "pg";

const TABLES = {
  members: new Set(["id", "name", "created_at"]),
} as const;

const MAX_OPERATIONS = 500;
const MAX_ID_LENGTH = 128;

export type UploadOperation = {
  table: keyof typeof TABLES;
  op: "PUT" | "PATCH" | "DELETE";
  id: string;
  data: Record<string, unknown>;
};

export class UploadValidationError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function validateOperations(value: unknown): UploadOperation[] {
  if (!Array.isArray(value)) {
    throw new UploadValidationError("ops array required");
  }
  if (value.length > MAX_OPERATIONS) {
    throw new UploadValidationError(
      `too many operations; maximum is ${MAX_OPERATIONS}`,
    );
  }

  return value.map((candidate, index) => {
    if (!isRecord(candidate)) {
      throw new UploadValidationError(`operation ${index} must be an object`);
    }

    const { table, op, id } = candidate;
    const data = candidate.data ?? {};
    if (typeof table !== "string" || !(table in TABLES)) {
      throw new UploadValidationError(`operation ${index} has unknown table`);
    }
    if (op !== "PUT" && op !== "PATCH" && op !== "DELETE") {
      throw new UploadValidationError(`operation ${index} has unknown op`);
    }
    if (
      typeof id !== "string" ||
      id.length === 0 ||
      id.length > MAX_ID_LENGTH
    ) {
      throw new UploadValidationError(`operation ${index} has invalid id`);
    }
    if (!isRecord(data)) {
      throw new UploadValidationError(`operation ${index} has invalid data`);
    }

    const allowedColumns = TABLES[table as keyof typeof TABLES];
    const sanitized = Object.fromEntries(
      Object.entries(data).filter(
        ([column]) => column !== "id" && allowedColumns.has(column),
      ),
    );

    return {
      table: table as keyof typeof TABLES,
      op,
      id,
      data: sanitized,
    };
  });
}

export function buildStatement(operation: UploadOperation): {
  text: string;
  values: unknown[];
} | null {
  const { table, op, id, data } = operation;
  const entries = Object.entries(data);

  if (op === "DELETE") {
    return { text: `DELETE FROM "${table}" WHERE id = $1`, values: [id] };
  }
  if (op === "PATCH") {
    if (entries.length === 0) return null;
    const assignments = entries
      .map(([column], index) => `"${column}" = $${index + 1}`)
      .join(", ");
    return {
      text: `UPDATE "${table}" SET ${assignments} WHERE id = $${entries.length + 1}`,
      values: [...entries.map(([, value]) => value), id],
    };
  }

  const names = ["id", ...entries.map(([column]) => column)];
  const values = [id, ...entries.map(([, value]) => value)];
  const placeholders = names.map((_, index) => `$${index + 1}`).join(", ");
  const updates =
    entries
      .map(([column]) => `"${column}" = EXCLUDED."${column}"`)
      .join(", ") || '"id" = EXCLUDED."id"';
  return {
    text: `INSERT INTO "${table}" (${names.map((name) => `"${name}"`).join(", ")}) VALUES (${placeholders}) ON CONFLICT (id) DO UPDATE SET ${updates}`,
    values,
  };
}

export async function applyOperations(
  client: Pick<PoolClient, "query">,
  operations: UploadOperation[],
): Promise<void> {
  for (const operation of operations) {
    const statement = buildStatement(operation);
    if (statement) await client.query(statement.text, statement.values);
  }
}
