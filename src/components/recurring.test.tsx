import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { newExpenseValues } from "@/lib/validation/expense";

const actions = vi.hoisted(() => ({
  pauseAction: vi.fn(),
  resumeAction: vi.fn(),
  skipNextAction: vi.fn(),
  cancelAction: vi.fn(),
  changeAmountAction: vi.fn(),
  acceptDetectionAction: vi.fn(),
  dismissDetectionAction: vi.fn(),
  confirmOccurrenceAction: vi.fn(),
}));
vi.mock("@/app/(app)/expenses/recurring/actions", () => actions);
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { EditRecurringPrompt } from "./EditRecurringPrompt";
import { ExpenseForm } from "./ExpenseForm";
import { RepeatFields } from "./RepeatFields";

const TODAY = "2026-11-21";
const MUSIC = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockReset().mockResolvedValue({});
  router.push.mockReset();
  router.refresh.mockReset();
});

describe("EditRecurringPrompt", () => {
  it('offers exactly "Just this payment" and "This and future payments"', () => {
    const onChoose = vi.fn();
    render(<EditRecurringPrompt open name="Spotify" onChoose={onChoose} onCancel={() => {}} />);
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Just this payment" }));
    expect(onChoose).toHaveBeenLastCalledWith("this");
    fireEvent.click(within(dialog).getByRole("button", { name: "This and future payments" }));
    expect(onChoose).toHaveBeenLastCalledWith("this_and_future");
  });
});

describe("RepeatFields", () => {
  it("is a small Repeat button reading Never; its sheet offers Never and the five frequencies", () => {
    const onChange = vi.fn();
    const { rerender } = render(<RepeatFields value={null} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Repeat: Never" })).toHaveAttribute("aria-haspopup", "dialog");
    fireEvent.click(screen.getByRole("button", { name: "Repeat: Never" }));
    const sheet = screen.getByRole("dialog", { name: "Repeat" });
    expect(within(sheet).getAllByRole("radio").map((o) => o.textContent)).toEqual([
      "Never",
      "Weekly",
      "Every 2 weeks",
      "Monthly",
      "Every 3 months",
      "Yearly",
    ]);
    fireEvent.click(within(sheet).getByRole("radio", { name: "Weekly" }));
    expect(onChange).toHaveBeenLastCalledWith("weekly");
    rerender(<RepeatFields value="weekly" onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Repeat: Weekly" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Repeat: Weekly" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Repeat" })).getByRole("radio", { name: "Never" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe("ExpenseForm and recurring payments", () => {
  const categories = [{ id: MUSIC, name: "Music", kind: "want" as const }];
  const save = vi.fn();
  beforeEach(() => save.mockReset().mockResolvedValue(undefined));
  const submit = async () => {
    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Save expense" })[0]);
    });
  };

  it("saves a new expense with Repeat on as the first payment of a monthly rule", async () => {
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY}
        initial={newExpenseValues({ category: MUSIC }, categories, TODAY)} returnTo="/expenses" save={save} />,
    );
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "11.99" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Spotify" } });
    fireEvent.click(screen.getByRole("button", { name: "Repeat: Never" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Repeat" })).getByRole("radio", { name: "Monthly" }));
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: "Spotify", amountPence: 1199, repeat: "monthly" }));
  });

  const editing = {
    name: "Spotify", amountText: "11.99", date: "2026-11-15", categoryId: MUSIC, fundId: null, accountLabel: "", notes: "",
  };
  function renderRecurring(extra: { unchecked?: boolean; markChecked?: () => Promise<{ error?: string }> } = {}) {
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY} initial={editing} returnTo="/expenses"
        save={save} remove={vi.fn()} recurring {...extra} />,
    );
  }

  it("has no Repeat toggle when editing", () => {
    renderRecurring();
    expect(screen.queryByRole("button", { name: /^Repeat/ })).not.toBeInTheDocument();
  });

  it("asks which payments a changed amount applies to, then saves with that choice", async () => {
    renderRecurring();
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "12.99" } });
    await submit();
    expect(save).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "This and future payments" }));
    });
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ amountPence: 1299, amountScope: "this_and_future" }));
  });

  it("doesn't ask when only other fields change", async () => {
    renderRecurring();
    fireEvent.change(screen.getByLabelText("Notes (optional)"), { target: { value: "family plan" } });
    await submit();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(save).toHaveBeenCalledWith(expect.not.objectContaining({ amountScope: expect.anything() }));
  });

  it('offers "Mark as checked" on an unchecked payment', async () => {
    const markChecked = vi.fn().mockResolvedValue({});
    renderRecurring({ unchecked: true, markChecked });
    expect(screen.getByText(/Added automatically/)).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Mark as checked" }));
    });
    expect(markChecked).toHaveBeenCalled();
    expect(router.refresh).toHaveBeenCalled();
  });
});
