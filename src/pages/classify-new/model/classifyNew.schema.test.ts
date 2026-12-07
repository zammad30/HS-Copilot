import { describe, expect, it } from "vitest";
import { classifyNewFormSchema, fieldErrorsFrom } from "./classifyNew.schema";

describe("classifyNewFormSchema - attribute limits", () => {
  const base = { description: "Wireless earbuds" };

  it("accepts attributes of 200 characters", () => {
    expect(
      classifyNewFormSchema.safeParse({
        ...base,
        material: "m".repeat(200),
        intendedUse: "u".repeat(200),
      }).success,
    ).toBe(true);
  });

  it("refuses a material or intended use over 200 characters, with an error per field", () => {
    const result = classifyNewFormSchema.safeParse({
      ...base,
      material: "m".repeat(201),
      intendedUse: "u".repeat(201),
    });
    expect(fieldErrorsFrom(result)).toEqual({
      material: "Use 200 characters or fewer.",
      intendedUse: "Use 200 characters or fewer.",
    });
  });
});
