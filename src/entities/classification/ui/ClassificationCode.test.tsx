import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ClassificationCode } from "./ClassificationCode";

describe("ClassificationCode", () => {
  it("shows the final code when there is one", () => {
    render(
      <ClassificationCode
        classification={{ suggestedCode: "8518.30.0000", finalCode: "8518.40.0000" }}
      />,
    );
    expect(screen.getByText("8518.40.0000")).toBeInTheDocument();
  });

  it("shows the suggested code without a final code", () => {
    render(<ClassificationCode classification={{ suggestedCode: "8518.30.0000" }} />);
    expect(screen.getByText("8518.30.0000")).toBeInTheDocument();
  });

  it("shows a Pending label while the suggested code is empty", () => {
    render(<ClassificationCode classification={{ suggestedCode: "" }} />);
    expect(screen.getByText("Pending")).toBeInTheDocument();
  });
});
