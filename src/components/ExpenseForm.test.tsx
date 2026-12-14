import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { newExpenseValues } from "@/lib/validation/expense";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { ExpenseForm } from "./ExpenseForm";

const RENT = "11111111-1111-4111-8111-111111111111";
const GROCERIES = "22222222-2222-4222-8222-222222222222";
const GIFTS = "33333333-3333-4333-8333-333333333333";
const HOLIDAY = "44444444-4444-4444-8444-444444444444";
const categories = [
  { id: GIFTS, name: "Gifts", kind: "want" as const },
  { id: GROCERIES, name: "Groceries", kind: "need" as const },
  { id: RENT, name: "Rent", kind: "need" as const },
];
const TODAY = "2026-11-21";
const save = vi.fn();
const remove = vi.fn();

function renderNew(params: { category?: string; date?: string } = {}, funds: { id: string; name: string }[] = []) {
  return render(
    <ExpenseForm
      categories={categories}
      funds={funds}
      today={TODAY}
      initial={newExpenseValues(params, categories, TODAY)}
      returnTo="/budget"
      save={save}
    />,
  );
}

const amount = () => screen.getByLabelText("Amount");
const categoryGroup = () => screen.getByRole("radiogroup", { name: "Category" });
const submit = async () => {
  await act(async () => {
    fireEvent.click(screen.getAllByRole("button", { name: "Save expense" })[0]);
  });
};
function fill(values: { amount?: string; name?: string; category?: string }) {
  if (values.amount !== undefined) fireEvent.change(amount(), { target: { value: values.amount } });
  if (values.name !== undefined) fireEvent.change(screen.getByLabelText("Name"), { target: { value: values.name } });
  if (values.category !== undefined) chooseCategory(values.category);
}
/** Picks a category chip by id, through More when it isn't shown; "new" picks New category. */
function chooseCategory(id: string) {
  const name = id === "new" ? "New category…" : categories.find((c) => c.id === id)!.name;
  const chip = within(categoryGroup()).queryByRole("radio", { name });
  if (chip) return fireEvent.click(chip);
  fireEvent.click(within(categoryGroup()).getByRole("button", { name: "More" }));
  const sheet = screen.getByRole("dialog", { name: "Category" });
  fireEvent.click(id === "new" ? within(sheet).getByRole("button", { name: "New category" }) : within(sheet).getByRole("radio", { name }));
}

beforeEach(() => {
  save.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
  push.mockReset();
});

describe("ExpenseForm", () => {
  it.each(["0", "12.555", ""])('rejects the amount "%s" with an inline message and does not save', async (text) => {
    renderNew({ category: RENT });
    fill({ amount: text, name: "Tesco" });
    await submit();
    expect(amount()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter an amount greater than £0.00, e.g. 12.50");
    expect(save).not.toHaveBeenCalled();
  });

  it('saves "£12.50" as 1250 pence with the name, category and date', async () => {
    renderNew({ category: GROCERIES });
    fill({ amount: "£12.50", name: " Tesco " });
    await submit();
    expect(save).toHaveBeenCalledWith({
      name: " Tesco ",
      amountPence: 1250,
      date: TODAY,
      category: { id: GROCERIES },
      fundId: null,
      accountLabel: "",
      notes: "",
    });
  });

  describe("suggested category", () => {
    const hints = { lastByName: { "card for mum": GIFTS }, usage: { [RENT]: 5, [GIFTS]: 1 } };
    const renderWithHints = () =>
      render(<ExpenseForm categories={categories} funds={[]} today={TODAY} initial={newExpenseValues({}, categories, TODAY)} returnTo="/expenses" save={save} hints={hints} />);
    const name = () => screen.getByPlaceholderText("What was it? e.g. Tesco");
    const chosen = () => within(categoryGroup()).getByRole("radio", { checked: true });

    it("typing a known shop picks the matching category, marked Suggested", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Tesco Metro" } });
      expect(chosen()).toHaveAccessibleName(/Groceries/);
      expect(screen.getByText("Suggested")).toBeInTheDocument();
    });

    it("a name used before picks its last category", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Card for Mum" } });
      expect(chosen()).toHaveAccessibleName(/Gifts/);
    });

    it("keeps a category you tapped, and clears its own suggestion when the name changes", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Tesco" } });
      fireEvent.change(name(), { target: { value: "Zzz" } });
      expect(within(categoryGroup()).queryByRole("radio", { checked: true })).toBeNull();
      fireEvent.click(within(categoryGroup()).getByRole("radio", { name: /Rent/ }));
      fireEvent.change(name(), { target: { value: "Tesco" } });
      expect(chosen()).toHaveAccessibleName(/Rent/);
      expect(screen.queryByText("Suggested")).toBeNull();
    });

    it("orders the chips by how often you use them", () => {
      renderWithHints();
      expect(within(categoryGroup()).getAllByRole("radio").map((r) => r.textContent)).toEqual(["Rent", "Gifts", "Groceries"]);
    });
  });

  it("?repeat=monthly opens with Repeat set to every month", () => {
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY} initial={newExpenseValues({}, categories, TODAY)} returnTo="/expenses" save={save} initialRepeat="monthly" />,
    );
    expect(screen.getByRole("button", { name: /^Repeat: Monthly/ })).toBeInTheDocument();
  });

  it("?category=<id> preselects the category; an unknown one leaves it to choose", () => {
    const { unmount } = renderNew({ category: RENT });
    expect(within(categoryGroup()).getByRole("radio", { name: "Rent" })).toHaveAttribute("aria-checked", "true");
    unmount();
    renderNew({ category: "not-mine" });
    expect(within(categoryGroup()).queryByRole("radio", { checked: true })).toBeNull();
  });

  it("shows categories as chips, and More lists them all in Needs and Wants with New category", () => {
    const many = [...categories, ...["Pets", "Travel", "Zoo"].map((name, i) => ({ id: `5555555${i}-5555-4555-8555-555555555555`, name, kind: "want" as const }))];
    render(<ExpenseForm categories={many} funds={[]} today={TODAY} initial={newExpenseValues({}, many, TODAY)} returnTo="/budget" save={save} />);
    expect(within(categoryGroup()).getAllByRole("radio").map((r) => r.textContent)).toEqual(["Gifts", "Groceries", "Pets", "Rent"]);
    fireEvent.click(within(categoryGroup()).getByRole("button", { name: "More" }));
    const sheet = screen.getByRole("dialog", { name: "Category" });
    expect(within(within(sheet).getByRole("radiogroup", { name: "Needs" })).getAllByRole("radio").map((r) => r.textContent)).toEqual(["Groceries", "Rent"]);
    expect(within(sheet).getByRole("radiogroup", { name: "Wants" })).toHaveTextContent("Zoo");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Zoo" }));
    expect(within(categoryGroup()).getByRole("radio", { name: "Zoo" })).toHaveAttribute("aria-checked", "true");
    expect(within(categoryGroup()).getByRole("radio", { name: "Zoo" })).toHaveFocus();
  });

  it("asks for a category before saving", async () => {
    renderNew();
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(categoryGroup()).toHaveAttribute("aria-invalid", "true");
    expect(save).not.toHaveBeenCalled();
  });

  it('hides "Paid from fund" when the user has no funds', () => {
    renderNew();
    expect(screen.queryByLabelText("Paid from fund")).toBeNull();
  });

  it('shows "Paid from fund" with None by default and the helper text when there are funds, and saves the fund', async () => {
    renderNew({ category: RENT }, [{ id: HOLIDAY, name: "Holiday" }]);
    const fund = screen.getByLabelText("Paid from fund");
    expect(fund).toHaveValue("");
    expect(within(fund).getByRole("option", { name: "None" })).toBeInTheDocument();
    expect(screen.getByText("Pay with money you saved in a fund. It won't count toward your budget.")).toBeInTheDocument();
    fireEvent.change(fund, { target: { value: HOLIDAY } });
    fill({ amount: "300", name: "Flights" });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fundId: HOLIDAY, category: { id: RENT } }));
  });

  it('defaults the date to today, shows "Today", and "Tomorrow" when it applies', () => {
    renderNew();
    const date = screen.getByLabelText("Date");
    expect(date).toHaveValue(TODAY);
    expect(screen.getByText("Today, 21 Nov")).toBeInTheDocument();
    fireEvent.change(date, { target: { value: "2026-11-22" } });
    expect(screen.getByText("Tomorrow, 22 Nov")).toBeInTheDocument();
  });

  it("starts on a tapped calendar date from ?date=, and on today when it isn't a real date", () => {
    const { unmount } = renderNew({ date: "2026-11-03" });
    expect(screen.getByLabelText("Date")).toHaveValue("2026-11-03");
    expect(screen.getByText("Tue 3 Nov")).toBeInTheDocument();
    unmount();
    renderNew({ date: "2026-02-30" });
    expect(screen.getByLabelText("Date")).toHaveValue(TODAY);
  });

  it('"New category" reveals its name and Need/Want, and saves them with the expense', async () => {
    renderNew();
    expect(screen.queryByLabelText("Category name")).toBeNull();
    fill({ amount: "20", name: "Birthday", category: "new" });
    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "Presents" } });
    fireEvent.click(screen.getByRole("radio", { name: "Want" }));
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: { name: "Presents", kind: "want" } }));
  });

  it("shows a server error on its field", async () => {
    save.mockResolvedValue({ error: "You already have a category called Gifts.", field: "newCategory" });
    renderNew();
    fill({ amount: "20", name: "Birthday", category: "new" });
    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "gifts" } });
    await submit();
    expect(screen.getByLabelText("Category name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("You already have a category called Gifts.");
  });

  it("announces a failure that belongs to no field above the form", async () => {
    save.mockResolvedValue({ error: "We couldn't save this expense. Check your connection and try again." });
    renderNew({ category: RENT });
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't save this expense.");
  });

  it("refuses a date more than a year ahead inline, without saving", async () => {
    renderNew({ category: RENT });
    fill({ amount: "5", name: "Tesco" });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2028-01-01" } });
    await submit();
    expect(screen.getByLabelText("Date")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a date within the last 10 years or the next 12 months.");
    expect(save).not.toHaveBeenCalled();
  });

  it("limits the date picker to the allowed range", () => {
    renderNew();
    expect(screen.getByLabelText("Date")).toHaveAttribute("min", "2016-11-21");
    expect(screen.getByLabelText("Date")).toHaveAttribute("max", "2027-11-21");
  });

  it("close goes back to where the form was opened from", () => {
    renderNew();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    expect(push).toHaveBeenCalledWith("/budget");
  });

  it("has no Delete Expense button when adding", () => {
    renderNew();
    expect(screen.queryByRole("button", { name: "Delete Expense" })).toBeNull();
  });
});

describe("ExpenseForm editing", () => {
  const initial = {
    name: "Tesco",
    amountText: "25.00",
    date: "2026-11-04",
    categoryId: GROCERIES,
    fundId: null,
    accountLabel: "Monzo",
    notes: "",
  };

  function renderEdit() {
    render(
      <ExpenseForm
        categories={categories}
        funds={[]}
        today={TODAY}
        initial={initial}
        returnTo="/expenses"
        save={save}
        remove={remove}
      />,
    );
  }

  it("starts from the expense and saves the changes", async () => {
    renderEdit();
    expect(screen.getByRole("heading", { name: "Edit expense" })).toBeInTheDocument();
    expect(amount()).toHaveValue("25.00");
    expect(screen.getByLabelText("Account")).toHaveValue("Monzo");
    fill({ amount: "30" });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: "Tesco", amountPence: 3000, date: "2026-11-04", accountLabel: "Monzo" }));
  });

  it('shows "Deleting…" on Delete while deleting, leaving the Save label alone', async () => {
    remove.mockReturnValue(new Promise(() => {}));
    renderEdit();
    fireEvent.click(screen.getByRole("button", { name: "Delete Expense" }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    });
    expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Save expense" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Saving…" })).toBeNull();
  });

  it("deletes only after confirming", async () => {
    renderEdit();
    fireEvent.click(screen.getByRole("button", { name: "Delete Expense" }));
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete Expense" }));
    await act(async () => {
      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));
    });
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe("ExpenseForm: paid with cash", () => {
  const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const full = { id: A, date: "2026-11-20", createdAt: "2026-11-20T08:00:00Z", localAmount: 500000, homeAmount: 11000, leftLocal: 500000, leftHome: 11000 };
  const FUND = [{ id: "ffffffff-ffff-4fff-8fff-ffffffffffff", name: "Holiday" }];

  function renderCash(cashSources: Record<string, (typeof full)[]>) {
    return render(
      <ExpenseForm
        categories={categories}
        funds={FUND}
        today={TODAY}
        initial={newExpenseValues({ category: RENT }, categories, TODAY)}
        returnTo="/budget"
        save={save}
        cashSources={cashSources}
      />,
    );
  }
  const payCash = () => fireEvent.change(screen.getByRole("combobox", { name: "Paid with" }), { target: { value: "cash" } });

  it("prices cash from the withdrawal's rate, hides fund and repeat, and sends the local amount", async () => {
    renderCash({ THB: [full] });
    expect(screen.getByRole("combobox", { name: "Paid with" })).toHaveValue("card");
    payCash();
    expect(screen.getByLabelText("Currency")).toHaveValue("THB");
    expect(screen.queryByLabelText("Paid from fund")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Repeat/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Repeat")).not.toBeInTheDocument();
    fill({ amount: "200", name: "Lunch" });
    expect(screen.getByText("≈ £4.40 at £1 = 45.45 THB")).toBeInTheDocument();
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ paidWith: "cash", cash: { currency: "THB", amount: 20000 }, fundId: null }));
    expect(save.mock.calls[0][0]).not.toHaveProperty("repeat");
  });

  it("a spend crossing two withdrawals shows each part at its own rate", () => {
    renderCash({ THB: [{ ...full, leftLocal: 10000, leftHome: 220 }, { ...full, id: B, date: "2026-11-21", homeAmount: 10700, leftHome: 10700 }] });
    payCash();
    fill({ amount: "300" });
    expect(screen.getByText("฿100.00 at £1 = 45.45 THB")).toBeInTheDocument();
    expect(screen.getByText("฿200.00 at £1 = 46.73 THB")).toBeInTheDocument();
    expect(screen.getByText("≈ £6.48 in all")).toBeInTheDocument();
  });

  it("says how much cash there is when the amount is more", () => {
    renderCash({ THB: [full] });
    payCash();
    fill({ amount: "6,000" });
    expect(screen.getByText("You have ฿5,000.00 in cash.")).toBeInTheDocument();
  });

  it("with no cash, points to Take out cash", () => {
    renderCash({});
    payCash();
    expect(screen.getByText("No cash to spend yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", "/expenses/cash/new");
  });

  it("with no cash, saving says why instead of failing silently", async () => {
    renderCash({});
    payCash();
    fill({ name: "Lunch" });
    await submit();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Enter how much cash you paid, more than 0.");
  });

  it("shows the server's 'not enough cash' on the amount", async () => {
    save.mockResolvedValueOnce({ error: "You have ฿100.00 in cash.", field: "amount" });
    renderCash({ THB: [full] });
    payCash();
    fill({ amount: "200", name: "Lunch" });
    await submit();
    expect(amount()).toHaveAttribute("aria-invalid", "true");
  });

  it("a recurring payment has no Paid with choice", () => {
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY} initial={newExpenseValues({}, categories, TODAY)} returnTo="/" save={save} remove={remove} recurring cashSources={{ THB: [full] }} />,
    );
    expect(screen.queryByRole("radiogroup", { name: "Paid with" })).not.toBeInTheDocument();
  });
});

describe("Add another", () => {
  const addAnother = vi.fn();
  const undo = vi.fn();
  beforeEach(() => {
    addAnother.mockReset().mockResolvedValue({ saved: { id: "t9", safePerDayPence: 4120, until: "2026-12-23" } });
    undo.mockReset().mockResolvedValue({});
  });
  const renderAdd = () =>
    render(
      <ExpenseForm
        categories={categories}
        funds={[]}
        today={TODAY}
        initial={newExpenseValues({ category: GROCERIES }, categories, TODAY)}
        returnTo="/budget"
        save={save}
        addAnother={addAnother}
        undo={undo}
      />,
    );

  it("saves, clears the amount and name, keeps the category and date, and says what you can spend a day", async () => {
    renderAdd();
    fill({ amount: "4.50", name: "Coffee" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    });
    expect(addAnother).toHaveBeenCalledWith(expect.objectContaining({ name: "Coffee", amountPence: 450, category: { id: GROCERIES } }));
    expect(save).not.toHaveBeenCalled();
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Saved · Groceries £4.50");
    expect(toast).toHaveTextContent("You can spend £41.20 a day until 23 Dec");
    expect(amount()).toHaveValue("");
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(within(categoryGroup()).getByRole("radio", { name: "Groceries" })).toHaveAttribute("aria-checked", "true");
    expect(amount()).toHaveFocus();
  });

  it("Undo removes the one just saved", async () => {
    renderAdd();
    fill({ amount: "4.50", name: "Coffee" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    });
    expect(undo).toHaveBeenCalledWith("t9");
    expect(screen.getByRole("status")).toHaveTextContent("Coffee removed");
  });

  it("isn't offered when editing", () => {
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY} returnTo="/budget" save={save} remove={remove}
        initial={{ name: "Tesco", amountText: "5", date: TODAY, categoryId: RENT, fundId: null, accountLabel: "", notes: "" }} />,
    );
    expect(screen.queryByRole("button", { name: "Add another" })).toBeNull();
  });
});

describe("Which debt? (step 4)", () => {
  const DEBTS = "55555555-5555-4555-8555-555555555555";
  const CARD = "66666666-6666-4666-8666-666666666666";
  const withDebts = [...categories, { id: DEBTS, name: "Debts", kind: "need" as const }];
  const debts = [
    { id: CARD, name: "Credit card", leftPence: 98000 },
    { id: "77777777-7777-4777-8777-777777777777", name: "Owe Mum", leftPence: 30000 },
  ];
  const renderWith = (initial = newExpenseValues({ category: DEBTS }, withDebts, TODAY)) =>
    render(<ExpenseForm categories={withDebts} funds={[]} debts={debts} today={TODAY} initial={initial} returnTo="/budget" save={save} />);

  it("asks which debt in the Debts category, says what it does, and sends the pick", async () => {
    renderWith({ ...newExpenseValues({ category: DEBTS }, withDebts, TODAY), debtId: CARD });
    const group = screen.getByRole("radiogroup", { name: "Which debt?" });
    expect(within(group).getByRole("radio", { name: "Credit card" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.change(amount(), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Card payment" } });
    expect(screen.getByText("Counts in your Debts budget and brings Credit card down to £880.00 left.")).toBeTruthy();
    fireEvent.click(within(group).getByRole("radio", { name: "None" }));
    expect(screen.getByText("Counts in your Debts budget. No debt changes.")).toBeTruthy();
    fireEvent.click(within(group).getByRole("radio", { name: "Owe Mum" }));
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ debtId: "77777777-7777-4777-8777-777777777777" }));
  });

  it("says when a payment pays a debt off", () => {
    renderWith({ ...newExpenseValues({ category: DEBTS }, withDebts, TODAY), debtId: CARD });
    fireEvent.change(amount(), { target: { value: "980" } });
    expect(screen.getByText("Counts in your Debts budget and pays off Credit card.")).toBeTruthy();
  });

  it("isn't asked in other categories, and sends nothing then", async () => {
    renderWith(newExpenseValues({ category: GROCERIES }, withDebts, TODAY));
    expect(screen.queryByRole("radiogroup", { name: "Which debt?" })).toBeNull();
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(save.mock.calls[0][0]).not.toHaveProperty("debtId");
  });
});
