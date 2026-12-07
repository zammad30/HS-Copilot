import { describe, expect, it } from "vitest";
import { parseCsv } from "@/shared/lib/parseCsv";
import { buildCleanedCsv } from "./cleanCsv";

describe("buildCleanedCsv", () => {
  it("drops rows whose description is empty or blank and keeps the header", () => {
    const csv = buildCleanedCsv(
      ["description", "sku"],
      [
        ["Blue widget", "W-1"],
        ["", "W-2"],
        ["   ", "W-3"],
        ["Red widget", "W-4"],
      ],
      0,
    );

    expect(csv).toBe("description,sku\r\nBlue widget,W-1\r\nRed widget,W-4\r\n");
  });

  it("quotes cells with commas, quotes and line breaks so they survive a round trip", () => {
    const rows = [['Widget, "large"\nwith a note', "W-1"]];
    const csv = buildCleanedCsv(["description", "sku"], rows, 0);

    const parsed = parseCsv(csv);
    expect(parsed).toEqual({ ok: true, headers: ["description", "sku"], rows });
  });

  it("uses the mapped column, not the first one", () => {
    const csv = buildCleanedCsv(
      ["sku", "description"],
      [
        ["W-1", ""],
        ["W-2", "Red widget"],
      ],
      1,
    );

    expect(csv).toBe("sku,description\r\nW-2,Red widget\r\n");
  });

  it("returns only the header when every row is empty", () => {
    expect(buildCleanedCsv(["description"], [[""], [" "]], 0)).toBe("description\r\n");
  });
});
