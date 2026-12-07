import { describe, expect, it } from "vitest";
import { createOverrideFormSchema } from "./decision.schema";

describe("createOverrideFormSchema", () => {
  const schema = createOverrideFormSchema("8518.30.0000", "US_HTS");

  it("rejects the current code however it is formatted", () => {
    for (const code of ["8518.30.0000", "8518300000", "8518 30 0000", "8518-30-0000"]) {
      const result = schema.safeParse({ code, reason: "Because" });
      expect(result.success).toBe(false);
    }
  });

  it("accepts a different code", () => {
    expect(schema.safeParse({ code: "8518.40.0000", reason: "Because" }).success).toBe(true);
  });
});
