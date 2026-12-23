import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ saveCategoryAction: vi.fn() }));
vi.mock("@/app/(app)/budget/actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), back: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { CategoryForm } from "./CategoryForm";

beforeEach(() => actions.saveCategoryAction.mockReset().mockResolvedValue(undefined));

const preview = () => screen.getByRole("button", { name: "Change icon" }).querySelector("[data-icon]")!;

describe("New category (D4–D6)", () => {
  it("has Close, the title, '?' with its hint, the fields and a disabled Create category", () => {
    render(<CategoryForm category={null} suggestedColour="6" />);
    expect(screen.getByRole("heading", { level: 1, name: "New category" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(router.push).toHaveBeenCalledWith("/budget");
    expect(screen.getByRole("button", { name: "Change icon" })).toHaveTextContent("?");
    expect(screen.getByText("Type a name and we’ll pick an icon")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("placeholder", "e.g. Pets");
    expect(screen.getByText("Need or want")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Want" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Green" })).toBeChecked();
    expect(screen.getByLabelText("Budget each period")).toHaveAttribute("placeholder", "£0");
    expect(screen.getByText("Optional. You can set it later.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create category" })).toBeDisabled();
  });

  it("typing a name picks an icon (D5) until one is chosen (D6)", () => {
    render(<CategoryForm category={null} suggestedColour="6" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Pets" } });
    expect(preview()).toHaveAttribute("data-icon", "paw");
    expect(screen.getByText("Picked from the name. Tap to change.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Change icon" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Choose an icon" })).getByRole("radio", { name: "gift" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Pets and vets" } });
    expect(preview()).toHaveAttribute("data-icon", "gift");
  });

  it("saves name, kind, icon, colour and the budget amount", async () => {
    render(<CategoryForm category={null} suggestedColour="6" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "  Pets " } });
    fireEvent.click(screen.getByRole("radio", { name: "Need" }));
    fireEvent.click(screen.getByRole("radio", { name: "Teal" }));
    fireEvent.change(screen.getByLabelText("Budget each period"), { target: { value: "45" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create category" }));
    });
    expect(actions.saveCategoryAction).toHaveBeenCalledWith(null, { name: "  Pets ", kind: "need", icon: "paw", colour: "3", budgetPence: 4500 });
  });

  it("an empty budget is sent as null", async () => {
    render(<CategoryForm category={null} suggestedColour="6" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Pets" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create category" }));
    });
    expect(actions.saveCategoryAction).toHaveBeenCalledWith(null, expect.objectContaining({ budgetPence: null }));
  });
});

describe("Edit category (D7)", () => {
  it("says what is wrong with a budget it can't read, and won't save it", () => {
    render(<CategoryForm category={null} suggestedColour="6" />);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Pets" } });
    fireEvent.change(screen.getByLabelText("Budget each period"), { target: { value: "lots" } });
    const field = screen.getByLabelText("Budget each period");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Enter £0.00 or more, e.g. 12.50");
    expect(field.closest("label")).toHaveClass("border-danger-fg", "focus-within:border-selected");
    expect(screen.getByRole("button", { name: "Create category" })).toBeDisabled();
  });

  it("starts from the category and its budget, says what a change applies to, and shows the server's error", async () => {
    actions.saveCategoryAction.mockResolvedValue({ error: "You already have a category called Rent." });
    render(<CategoryForm category={{ id: "c1", name: "Grocery", kind: "need", icon: "cart", colour: "6" }} suggestedColour="5" budgetPence={20000} />);
    expect(screen.getByRole("heading", { level: 1, name: "Edit category" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Grocery");
    expect(screen.getByLabelText("Budget each period")).toHaveValue("£200");
    expect(screen.getByText("Changes this budget and the ones after it.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Rent" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    });
    expect(actions.saveCategoryAction).toHaveBeenCalledWith("c1", { name: "Rent", kind: "need", icon: "cart", colour: "6", budgetPence: 20000 });
    expect(screen.getByText("You already have a category called Rent.")).toBeInTheDocument();
  });
});
