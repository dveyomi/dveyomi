import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FieldError, FormError } from "./FieldError";

describe("FieldError", () => {
  it("says what is wrong under its field: 13, danger ink, 4 above, with the id the field points at", () => {
    render(<FieldError id="e1">Enter an amount</FieldError>);
    const line = screen.getByText("Enter an amount");
    expect(line.tagName).toBe("P");
    expect(line).toHaveAttribute("id", "e1");
    expect(line).toHaveClass("text-caption", "text-danger-fg", "pt-1");
    // Words, never colour alone: the line is the message itself.
    expect(line).not.toHaveAttribute("role");
  });

  it("announces itself when it appears on its own (no field points at it)", () => {
    render(<FieldError announce>Choose a category</FieldError>);
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a category");
  });

  it("renders nothing without a message", () => {
    const { container } = render(<FieldError>{null}</FieldError>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("FormError", () => {
  it("is the one line above a form's buttons: 14, danger ink, announced", () => {
    render(<FormError>{"Couldn't save. Try again."}</FormError>);
    const line = screen.getByRole("alert");
    expect(line).toHaveClass("text-label", "text-danger-fg");
  });

  it("renders nothing without a message", () => {
    const { container } = render(<FormError>{undefined}</FormError>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("error lines are never hand-built", () => {
  // Task 9 left `text-caption text-danger-fg` lines built by hand in the E forms; every form takes the ds piece.
  it("no screen component writes its own red error line", () => {
    const root = path.join(import.meta.dirname, "..");
    const files = readdirSync(root).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
    const offenders = files.filter((f) => /<p[^>]*className="[^"]*text-(?:caption|label|body) text-danger-fg/.test(readFileSync(path.join(root, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});

