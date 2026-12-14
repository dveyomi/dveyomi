import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScreenHeader } from ".";

describe("ScreenHeader on a detail screen", () => {
  it("has a round Back, the title centred, and a round action on the right (boards J03, J11)", () => {
    render(
      <ScreenHeader
        kind="back"
        centred
        title="🇹🇼 Taiwan"
        closeLabel="Back"
        closeHref="/expenses/trips"
        action={<button type="button">Trip options</button>}
      />,
    );
    const back = screen.getByRole("link", { name: "Back" });
    expect(back).toHaveAttribute("href", "/expenses/trips");
    expect(back.className).toContain("size-11");
    expect(back.className).toContain("rounded-pill");
    const title = screen.getByRole("heading", { level: 1, name: "🇹🇼 Taiwan" });
    expect(title.className).toContain("text-center");
    expect(screen.getByRole("button", { name: "Trip options" })).toBeInTheDocument();
  });

  it("keeps the title centred with an empty space where there is no action", () => {
    const { container } = render(<ScreenHeader kind="back" centred title="Trips" closeLabel="Back" closeHref="/expenses" />);
    expect(screen.getByRole("heading", { level: 1, name: "Trips" }).className).toContain("text-center");
    expect(container.querySelector('[aria-hidden="true"].size-11')).not.toBeNull();
  });
});
