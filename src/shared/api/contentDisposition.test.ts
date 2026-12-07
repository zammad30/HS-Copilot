import { describe, expect, it } from "vitest";
import { filenameFromContentDisposition } from "./contentDisposition";

describe("filenameFromContentDisposition", () => {
  it("reads a quoted filename", () => {
    expect(
      filenameFromContentDisposition(
        'attachment; filename="hs-copilot-classifications-2026-12-07.csv"',
      ),
    ).toBe("hs-copilot-classifications-2026-12-07.csv");
  });

  it("reads a bare filename", () => {
    expect(filenameFromContentDisposition("attachment; filename=export.csv")).toBe("export.csv");
  });

  it("prefers the extended filename*", () => {
    expect(
      filenameFromContentDisposition(
        "attachment; filename=\"fallback.csv\"; filename*=UTF-8''caf%C3%A9.csv",
      ),
    ).toBe("café.csv");
  });

  it("strips any path from the name", () => {
    expect(filenameFromContentDisposition('attachment; filename="../../etc/passwd"')).toBe(
      "passwd",
    );
    expect(filenameFromContentDisposition('attachment; filename="C:\\temp\\a.csv"')).toBe("a.csv");
  });

  it("returns undefined when there is no usable filename", () => {
    expect(filenameFromContentDisposition(null)).toBeUndefined();
    expect(filenameFromContentDisposition("attachment")).toBeUndefined();
    expect(filenameFromContentDisposition('attachment; filename=""')).toBeUndefined();
  });
});
