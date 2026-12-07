import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api";
import { describeUploadError } from "./uploadErrors";

describe("describeUploadError", () => {
  it("lists the rows the API rejected, in its own order", () => {
    const error = new ApiError("Invalid CSV", {
      code: "invalid_csv",
      status: 422,
      details: {
        issues: [
          { row: 7, message: "Description is empty" },
          { row: 9, message: "Description is too long" },
        ],
      },
    });

    expect(describeUploadError(error)).toEqual({
      message: "This file can't be used. Fix these problems and upload it again.",
      issues: ["Row 7: Description is empty", "Row 9: Description is too long"],
    });
  });

  it("still explains invalid_csv when the details are not in the expected shape", () => {
    const error = new ApiError("Invalid CSV", {
      code: "invalid_csv",
      status: 422,
      details: "nope",
    });
    expect(describeUploadError(error).issues).toEqual([]);
    expect(describeUploadError(error).message).toContain("can't be used");
  });

  it("explains a file over 5 MB (413)", () => {
    const error = new ApiError("Too large", { code: "payload_too_large", status: 413 });
    expect(describeUploadError(error).message).toBe("This file is larger than 5 MB.");
  });

  it("explains a file that is not a CSV (415)", () => {
    const error = new ApiError("Wrong type", { code: "unsupported_media_type", status: 415 });
    expect(describeUploadError(error).message).toBe("Choose a CSV file.");
  });

  it("falls back to the generic line for anything else", () => {
    const error = new ApiError("Boom", { code: "internal_error", status: 500 });
    expect(describeUploadError(error).message).toBe("We couldn't start the batch. Try again.");
    expect(describeUploadError(new Error("x")).message).toBe(
      "We couldn't start the batch. Try again.",
    );
  });
});
