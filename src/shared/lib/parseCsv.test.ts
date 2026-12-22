import { describe, expect, it } from "vitest";
import { detectDelimiter, matchColumns, parseCsv } from "./parseCsv";

describe("detectDelimiter", () => {
  it("picks a semicolon when the header line uses semicolons", () => {
    expect(detectDelimiter("description;sku;material\nBlue widget;W-1;Steel")).toBe(";");
  });

  it("keeps a comma for a comma header", () => {
    expect(detectDelimiter("description,sku,material\nBlue widget,W-1,Steel")).toBe(",");
  });

  it("falls back to a comma on a tie and when neither appears", () => {
    expect(detectDelimiter("a,b;c")).toBe(",");
    expect(detectDelimiter("description\nBlue widget")).toBe(",");
  });

  it("ignores delimiters inside quotes", () => {
    expect(detectDelimiter('"a,b,c,d";sku;material')).toBe(";");
  });

  it("reads the first non-blank line only", () => {
    expect(detectDelimiter("\r\n\n description;sku\na,b,c,d,e")).toBe(";");
  });
});

describe("parseCsv with a semicolon delimiter", () => {
  it("splits on semicolons and keeps a quoted semicolon intact", () => {
    const result = parseCsv('description;sku;material\n"Widget; large";W-1;Steel\nRed widget;W-2;');
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku", "material"],
      rows: [
        ["Widget; large", "W-1", "Steel"],
        ["Red widget", "W-2", ""],
      ],
    });
  });

  it("keeps commas inside the cells of a semicolon file", () => {
    expect(parseCsv("description;sku\nWidget, large;W-1")).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [["Widget, large", "W-1"]],
    });
  });

  it("keeps a blank line as one empty cell for the cleaner to drop", () => {
    const result = parseCsv("description;sku\n\nBlue;W-1");
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [[""], ["Blue", "W-1"]],
    });
  });
});

describe("parseCsv", () => {
  it("parses plain rows", () => {
    const result = parseCsv("description,sku\nBlue widget,W-1\nRed widget,W-2");
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [
        ["Blue widget", "W-1"],
        ["Red widget", "W-2"],
      ],
    });
  });

  it("parses quoted fields containing commas", () => {
    const result = parseCsv('description,sku\n"Widget, blue",W-1');
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [["Widget, blue", "W-1"]],
    });
  });

  it("parses quoted fields containing escaped quotes", () => {
    const result = parseCsv('description,sku\n"18"" monitor stand",W-1');
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [['18" monitor stand', "W-1"]],
    });
  });

  it("parses CRLF line endings", () => {
    const result = parseCsv("description,sku\r\nBlue widget,W-1\r\nRed widget,W-2");
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [
        ["Blue widget", "W-1"],
        ["Red widget", "W-2"],
      ],
    });
  });

  it("parses LF line endings", () => {
    const result = parseCsv("description,sku\nBlue widget,W-1");
    expect(result.ok).toBe(true);
  });

  it("drops a trailing blank line", () => {
    const result = parseCsv("description,sku\nBlue widget,W-1\n");
    expect(result).toEqual({
      ok: true,
      headers: ["description", "sku"],
      rows: [["Blue widget", "W-1"]],
    });
  });

  it("rejects more than 500 data rows", () => {
    const dataRows = Array.from({ length: 501 }, (_, index) => `Widget ${index},W-${index}`);
    const text = `description,sku\n${dataRows.join("\n")}`;
    expect(parseCsv(text)).toEqual({ ok: false, reason: "too_many_rows" });
  });

  it("accepts exactly 500 data rows", () => {
    const dataRows = Array.from({ length: 500 }, (_, index) => `Widget ${index},W-${index}`);
    const text = `description,sku\n${dataRows.join("\n")}`;
    const result = parseCsv(text);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.rows).toHaveLength(500);
  });

  it("rejects malformed input (unterminated quote)", () => {
    const result = parseCsv('description,sku\n"Unterminated,W-1');
    expect(result).toEqual({ ok: false, reason: "malformed" });
  });

  it("rejects empty input", () => {
    expect(parseCsv("")).toEqual({ ok: false, reason: "malformed" });
  });

  it("rejects a header row that is entirely blank", () => {
    expect(parseCsv(",,\nBlue widget,W-1")).toEqual({ ok: false, reason: "malformed" });
  });
});

describe("matchColumns", () => {
  it("matches aliases case-insensitively by exact or substring match", () => {
    const headers = ["Product Description", "SKU Code", "Material Type"];
    const result = matchColumns(headers, {
      description: ["description", "product"],
      sku: ["sku", "reference"],
      material: ["material"],
      jurisdiction: ["jurisdiction"],
    });
    expect(result).toEqual({
      description: "Product Description",
      sku: "SKU Code",
      material: "Material Type",
      jurisdiction: undefined,
    });
  });
});
