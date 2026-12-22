import { describe, expect, it } from "vitest";
import { candidateOptionLabel, shortCandidateTitle } from "./candidateOption";

const LONG_TITLE =
  "Other telephones for cellular networks or for other wireless networks > Radio telephones designed for installation in motor vehicles for the Public Cellular Radiotelecommunication Service";

describe("shortCandidateTitle", () => {
  it("keeps only the part after the last >", () => {
    expect(shortCandidateTitle("Telephones > Radio telephones")).toBe("Radio telephones");
  });

  it("returns a title without > unchanged", () => {
    expect(shortCandidateTitle("Wireless earphones")).toBe("Wireless earphones");
  });

  it("cuts a long last part to 60 characters including the ellipsis", () => {
    const short = shortCandidateTitle(LONG_TITLE);

    expect(short).toHaveLength(60);
    expect(short.endsWith("…")).toBe(true);
    expect(short.startsWith("Radio telephones designed for installation")).toBe(true);
  });

  it("does not cut a part of exactly 60 characters", () => {
    const sixty = "a".repeat(60);

    expect(shortCandidateTitle(sixty)).toBe(sixty);
  });

  it("falls back to the whole title when nothing follows the last >", () => {
    expect(shortCandidateTitle("Telephones >")).toBe("Telephones >");
  });
});

describe("candidateOptionLabel", () => {
  it("joins the code and the short title with a plain hyphen", () => {
    expect(candidateOptionLabel({ code: "8517.12.0000", title: LONG_TITLE })).toMatch(
      /^8517\.12\.0000 - Radio telephones designed for installation.+…$/,
    );
  });
});
