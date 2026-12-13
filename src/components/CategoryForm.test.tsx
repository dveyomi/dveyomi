import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ saveCategoryAction: vi.fn() }));
vi.mock("@/app/(app)/budget/actions", () => actions);

import { CategoryForm } from "./CategoryForm";

beforeEach(() => actions.saveCategoryAction.mockReset().mockResolvedValue(undefined));

const preview = () => screen.getByTestId("category-preview");

describe("CategoryForm", () => {
  it("a new category's icon follows its name until one is picked", () => {
    render(<CategoryForm category={null} suggestedColour="4" />);
    expect(screen.getByRole("button", { name: "Create category" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Gym" } });
    expect(preview()).toHaveAttribute("data-icon", "dumbbell");
    fireEvent.click(screen.getByRole("button", { name: "Change icon" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Choose an icon" })).getByRole("radio", { name: "gift" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Gym and swim" } });
    expect(preview()).toHaveAttribute("data-icon", "gift");
  });

  it("starts on the suggested colour, and saves name, kind, icon and colour", async () => {
    render(<CategoryForm category={null} suggestedColour="4" />);
    expect(screen.getByRole("radio", { name: "Rose" })).toBeChecked();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  Pets " } });
    fireEvent.click(screen.getByRole("radio", { name: "Need" }));
    fireEvent.click(screen.getByRole("radio", { name: "Teal" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create category" }));
    });
    expect(actions.saveCategoryAction).toHaveBeenCalledWith(null, { name: "  Pets ", kind: "need", icon: "paw", colour: "3" });
  });

  it("editing starts from the category, links to its budget and shows the server's error", async () => {
    actions.saveCategoryAction.mockResolvedValue({ error: "You already have a category called Rent." });
    render(<CategoryForm category={{ id: "c1", name: "Travel", kind: "want", icon: "plane", colour: "2" }} suggestedColour="5" />);
    expect(screen.getByLabelText("Name")).toHaveValue("Travel");
    expect(screen.getByRole("radio", { name: "Violet" })).toBeChecked();
    expect(screen.getByRole("link", { name: /^Budget each period/ })).toHaveAttribute("href", "/budget/edit?category=c1");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    });
    expect(actions.saveCategoryAction).toHaveBeenCalledWith("c1", { name: "Travel", kind: "want", icon: "plane", colour: "2" });
    expect(screen.getByText("You already have a category called Rent.")).toBeInTheDocument();
  });
});
