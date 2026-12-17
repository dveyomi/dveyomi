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
  // Task 9 left `text-caption text-danger-fg` lines built by hand in the E forms, and CategoryForm had one as
  // a <span>; every screen takes the ds piece. Scans src/app and src/components, but not ds itself or the
  // old components/ui library (its own fields carry their own lines until they are replaced).
  const src = path.join(import.meta.dirname, "..", "..");
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) return ["ds", "ui"].includes(e.name) && dir.endsWith("components") ? [] : walk(full);
      return e.name.endsWith(".tsx") && !e.name.endsWith(".test.tsx") ? [full] : [];
    });
  const handBuilt = /<(?:p|span|div)\b[^>]*className=["`{][^"`]*(?:text-(?:caption|label|body)\b[^"`]*text-danger-fg|text-danger-fg\b[^"`]*text-(?:caption|label|body)\b)/;

  it("no screen or component writes its own red error line (p, span or div)", () => {
    const offenders = [...walk(path.join(src, "app")), ...walk(path.join(src, "components"))].filter((f) => handBuilt.test(readFileSync(f, "utf8")));
    expect(offenders.map((f) => path.relative(src, f))).toEqual([]);
  });

  it("the check catches a <span> line too", () => {
    expect(handBuilt.test('<span role="alert" className="text-caption text-danger-fg">')).toBe(true);
  });
});
