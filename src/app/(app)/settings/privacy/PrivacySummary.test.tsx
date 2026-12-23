import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));

import { PrivacySummary } from "./PrivacySummary";

describe("Privacy (I4)", () => {
  it("three cards, What we keep, What Claude reads and What Claude never sees, then the full policy", () => {
    render(<PrivacySummary />);
    expect(screen.getByRole("heading", { name: "Privacy", level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["What we keep", "What Claude reads", "What Claude never sees"]);
    expect(screen.getByText(/When you add by voice, Claude reads the words you said/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the full privacy policy" })).toHaveAttribute("href", "/privacy");
  });
});
