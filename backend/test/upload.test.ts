import { describe, expect, test } from "bun:test";

import {
  buildStatement,
  UploadValidationError,
  validateOperations,
} from "../src/upload.js";

describe("PowerSync upload validation", () => {
  test("drops unknown columns and parameterizes values", () => {
    const [operation] = validateOperations([
      {
        table: "members",
        op: "PUT",
        id: "member-1",
        data: { name: "Robert'); DROP TABLE members;--", admin: true },
      },
    ]);

    expect(operation.data).toEqual({
      name: "Robert'); DROP TABLE members;--",
    });
    const statement = buildStatement(operation);
    expect(statement?.text).not.toContain("DROP TABLE");
    expect(statement?.values).toContain("Robert'); DROP TABLE members;--");
  });

  test("rejects table names, operation types, and malformed payloads", () => {
    expect(() =>
      validateOperations([
        { table: 'members"; DROP TABLE members;--', op: "DELETE", id: "1" },
      ]),
    ).toThrow(UploadValidationError);
    expect(() =>
      validateOperations([{ table: "members", op: "UPSERT", id: "1" }]),
    ).toThrow(UploadValidationError);
    expect(() => validateOperations({})).toThrow(UploadValidationError);
  });

  test("caps batch size to bound transaction work", () => {
    expect(() =>
      validateOperations(
        Array.from({ length: 501 }, (_, index) => ({
          table: "members",
          op: "DELETE",
          id: String(index),
        })),
      ),
    ).toThrow(/maximum is 500/);
  });
});
