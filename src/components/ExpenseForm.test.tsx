import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n/client";
import { newExpenseValues } from "@/lib/validation/expense";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh, back: vi.fn() }) }));

import { ExpenseForm } from "./ExpenseForm";
import { takeExpenseToast } from "./expenseToast";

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
const categoryGroup = () => screen.getByRole("group", { name: "Category" });
const pill = (name: string | RegExp) => within(categoryGroup()).getByRole("button", { name });
const pressed = () => within(categoryGroup()).queryAllByRole("button", { pressed: true });
const submit = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
  });
};
function fill(values: { amount?: string; name?: string; category?: string }) {
  if (values.amount !== undefined) fireEvent.change(amount(), { target: { value: values.amount } });
  if (values.name !== undefined) fireEvent.change(screen.getByLabelText("Name"), { target: { value: values.name } });
  if (values.category !== undefined) chooseCategory(values.category);
}
/** Picks a category pill by id, through More when it isn't shown; "new" picks New category. */
function chooseCategory(id: string) {
  const name = categories.find((c) => c.id === id)?.name;
  const shown = name ? within(categoryGroup()).queryByRole("button", { name }) : null;
  if (shown) return fireEvent.click(shown);
  fireEvent.click(pill("More"));
  const sheet = screen.getByRole("dialog", { name: "Category" });
  fireEvent.click(within(sheet).getByRole("button", { name: id === "new" ? "New category" : name }));
}
/** Opens a picker row ("Date Today, 21 Nov") by its label. */
const openRow = (label: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${label} `) }));

beforeEach(() => {
  save.mockReset().mockResolvedValue(undefined);
  remove.mockReset().mockResolvedValue(undefined);
  push.mockReset();
  refresh.mockReset();
});

describe("ExpenseForm (C2)", () => {
  it.each(["0", "12.555", ""])('rejects the amount "%s" with an inline message and does not save', async (text) => {
    renderNew({ category: RENT });
    fill({ amount: text, name: "Tesco" });
    await submit();
    expect(amount()).toHaveAttribute("aria-invalid", "true");
    expect(amount()).toHaveFocus();
    expect(amount()).toHaveAccessibleDescription(/Enter an amount greater than £0.00, e.g. 12.50/);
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

  it("shows £0 and Tap to type an amount while empty, and Tap to change once typed (C2, C4)", () => {
    renderNew();
    expect(amount()).toHaveAttribute("placeholder", "£0");
    expect(screen.getByText("Tap to type an amount")).toBeInTheDocument();
    fill({ amount: "23.40" });
    expect(screen.getByText("Tap to change")).toBeInTheDocument();
  });

  it("labels Name and Category above their fields", () => {
    renderNew();
    expect(screen.getByLabelText("Name")).toHaveAttribute("placeholder", "What was it? e.g. Tesco");
    expect(categoryGroup()).toBeInTheDocument();
  });

  describe("suggested category (C4, C5, C6)", () => {
    const hints = { lastByName: { waitrose: GROCERIES }, usage: { [RENT]: 5, [GIFTS]: 1 } };
    const renderWithHints = () =>
      render(<ExpenseForm categories={categories} funds={[]} today={TODAY} initial={newExpenseValues({}, categories, TODAY)} returnTo="/expenses" save={save} hints={hints} />);
    const name = () => screen.getByLabelText("Name");

    it("a name used before picks its last category and says so (C4)", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Waitrose" } });
      expect(pressed().map((p) => p.textContent)).toEqual(["Groceries"]);
      expect(screen.getByText("Suggested: you chose Groceries for Waitrose last time")).toBeInTheDocument();
    });

    it("a known word picks the matching category and says which word (C5)", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Tesco Metro" } });
      expect(pressed().map((p) => p.textContent)).toEqual(["Groceries"]);
      expect(screen.getByText(/^Suggested because it says/)).toBeInTheDocument();
    });

    it("no match: nothing picked, the most used first (C6)", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Zzz" } });
      expect(pressed()).toHaveLength(0);
      expect(screen.queryByText(/^Suggested/)).toBeNull();
      expect(within(categoryGroup()).getAllByRole("button").map((r) => r.textContent)).toEqual(["Rent", "Gifts", "Groceries", "More"]);
    });

    it("keeps a category you tapped when the name changes", () => {
      renderWithHints();
      fireEvent.change(name(), { target: { value: "Tesco" } });
      fireEvent.click(pill("Rent"));
      fireEvent.change(name(), { target: { value: "Waitrose" } });
      expect(pressed().map((p) => p.textContent)).toEqual(["Rent"]);
      expect(screen.queryByText(/^Suggested/)).toBeNull();
    });
  });

  it("?category=<id> preselects the category; an unknown one leaves it to choose", () => {
    const { unmount } = renderNew({ category: RENT });
    expect(pill("Rent")).toHaveAttribute("aria-pressed", "true");
    unmount();
    renderNew({ category: "not-mine" });
    expect(pressed()).toHaveLength(0);
  });

  it("shows four pills and More, which lists every category in Needs and Wants with New category (C7)", () => {
    const many = [...categories, ...["Pets", "Travel", "Zoo"].map((name, i) => ({ id: `5555555${i}-5555-4555-8555-555555555555`, name, kind: "want" as const }))];
    render(<ExpenseForm categories={many} funds={[]} today={TODAY} initial={newExpenseValues({}, many, TODAY)} returnTo="/budget" save={save} />);
    expect(within(categoryGroup()).getAllByRole("button").map((r) => r.textContent)).toEqual(["Gifts", "Groceries", "Pets", "Rent", "More"]);
    fireEvent.click(pill("More"));
    const sheet = screen.getByRole("dialog", { name: "Category" });
    expect(within(within(sheet).getByRole("group", { name: "Needs" })).getAllByRole("button").map((r) => r.textContent)).toEqual(["Groceries", "Rent"]);
    expect(within(sheet).getByRole("group", { name: "Wants" })).toHaveTextContent("Zoo");
    fireEvent.click(within(sheet).getByRole("button", { name: "Zoo" }));
    expect(screen.queryByRole("dialog", { name: "Category" })).toBeNull();
    expect(pill("Zoo")).toHaveAttribute("aria-pressed", "true");
  });

  it("asks for a category before saving", async () => {
    renderNew();
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a category");
    expect(save).not.toHaveBeenCalled();
  });

  it('has no "Paid from" row when the user has no funds', () => {
    renderNew();
    expect(screen.queryByRole("button", { name: /^Paid from/ })).toBeNull();
  });

  it('"Paid from" reads Spending money, and picking a fund saves it', async () => {
    renderNew({ category: RENT }, [{ id: HOLIDAY, name: "Holiday" }]);
    expect(screen.getByRole("button", { name: "Paid from Spending money" })).toBeInTheDocument();
    openRow("Paid from");
    const sheet = screen.getByRole("dialog", { name: "Paid from" });
    fireEvent.click(within(sheet).getByRole("radio", { name: /Holiday/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Paid from Holiday" })).toBeInTheDocument();
    fill({ amount: "300", name: "Flights" });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fundId: HOLIDAY, category: { id: RENT } }));
  });

  it("the Date row reads Today and opens the date picker; a picked day is saved", async () => {
    renderNew({ category: RENT });
    expect(screen.getByRole("button", { name: "Date Today, 21 Nov" })).toBeInTheDocument();
    openRow("Date");
    const sheet = screen.getByRole("dialog", { name: "Date" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Yesterday" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Date Yesterday, 20 Nov" })).toBeInTheDocument();
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ date: "2026-11-20" }));
  });

  it("starts on a tapped calendar date from ?date=, and on today when it isn't a real date", () => {
    const { unmount } = renderNew({ date: "2026-11-03" });
    expect(screen.getByRole("button", { name: "Date Tue 3 Nov" })).toBeInTheDocument();
    unmount();
    renderNew({ date: "2026-02-30" });
    expect(screen.getByRole("button", { name: "Date Today, 21 Nov" })).toBeInTheDocument();
  });

  it("limits the date picker to the allowed range", () => {
    renderNew();
    openRow("Date");
    const sheet = screen.getByRole("dialog", { name: "Date" });
    expect(within(sheet).getByRole("button", { name: "Previous month" })).toBeEnabled();
  });

  it('"New category" asks its name and Need or Want, and saves them with the expense', async () => {
    renderNew();
    expect(screen.queryByLabelText("Category name")).toBeNull();
    fill({ amount: "20", name: "Birthday", category: "new" });
    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "Presents" } });
    fireEvent.click(screen.getByRole("radio", { name: "Want" }));
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ category: { name: "Presents", kind: "want" } }));
  });

  it("tapping the New category pill opens the category sheet again", () => {
    renderNew();
    fill({ category: "new" });
    expect(screen.queryByRole("dialog", { name: "Category" })).toBeNull();
    fireEvent.click(pill("New category"));
    expect(screen.getByRole("dialog", { name: "Category" })).toBeInTheDocument();
  });

  it("shows a server error on its field", async () => {
    save.mockResolvedValue({ error: "You already have a category called Gifts.", field: "newCategory" });
    renderNew();
    fill({ amount: "20", name: "Birthday", category: "new" });
    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "gifts" } });
    await submit();
    expect(screen.getByLabelText("Category name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("You already have a category called Gifts.")).toBeInTheDocument();
  });

  it("announces a failure that belongs to no field", async () => {
    save.mockResolvedValue({ error: "We couldn't save this expense. Check your connection and try again." });
    renderNew({ category: RENT });
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't save this expense.");
  });

  it("Close goes back to where the form was opened from", () => {
    renderNew();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(push).toHaveBeenCalledWith("/budget");
  });

  it("has no Delete button when adding", () => {
    renderNew();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("Repeat shares Date's box and opens the how-often sheet with Never ticked (C8)", async () => {
    renderNew({ category: RENT });
    fireEvent.change(screen.getByLabelText("Note (optional)"), { target: { value: "family plan" } });
    expect(screen.getByLabelText("Note (optional)")).toHaveClass("h-picker");
    const box = screen.getByRole("button", { name: /^Date / }).closest("[data-picker-group]")!;
    expect(within(box as HTMLElement).getByRole("button", { name: "Repeat Never" })).toBeInTheDocument();
    openRow("Repeat");
    const sheet = screen.getByRole("dialog", { name: "Repeat" });
    expect(sheet).toHaveTextContent("The app adds it for you on these dates. You can change or stop it in Recurring.");
    expect(within(sheet).getByRole("radio", { name: "Never" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Monthly" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Repeat Every month" })).toBeInTheDocument();
    fill({ amount: "11.99", name: "Spotify" });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ notes: "family plan", repeat: "monthly" }));
  });

  it("?repeat=monthly opens with Repeat set to Every month", () => {
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY} initial={newExpenseValues({}, categories, TODAY)} returnTo="/expenses" save={save} initialRepeat="monthly" />,
    );
    expect(screen.getByRole("button", { name: "Repeat Every month" })).toBeInTheDocument();
  });
});

describe("ExpenseForm editing (B10)", () => {
  const initial = {
    name: "Waitrose",
    amountText: "12.50",
    date: "2026-11-04",
    categoryId: GROCERIES,
    fundId: null,
    accountLabel: "Monzo",
    notes: "Weekly shop",
  };

  function renderEdit(extra: Partial<Parameters<typeof ExpenseForm>[0]> = {}) {
    render(<ExpenseForm categories={categories} funds={[]} today={TODAY} initial={initial} returnTo="/expenses" save={save} remove={remove} {...extra} />);
  }

  it("puts the expense's own category first, then the most used (B10)", () => {
    renderEdit({ hints: { lastByName: {}, usage: { [RENT]: 5, [GIFTS]: 1 } } });
    expect(within(categoryGroup()).getAllByRole("button").map((r) => r.textContent)).toEqual(["Groceries", "Rent", "Gifts", "More"]);
    expect(pill("Groceries")).toHaveAttribute("aria-pressed", "true");
    // Tapping another keeps the order: nothing jumps under your finger.
    fireEvent.click(pill("Rent"));
    expect(within(categoryGroup()).getAllByRole("button").map((r) => r.textContent)).toEqual(["Groceries", "Rent", "Gifts", "More"]);
  });

  it("is titled Expense with Back, starts from the expense, and keeps its account when saving", async () => {
    renderEdit();
    expect(screen.getByRole("heading", { name: "Expense" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/expenses");
    expect(amount()).toHaveValue("£12.50");
    expect(screen.getByLabelText("Note (optional)")).toHaveValue("Weekly shop");
    expect(screen.queryByLabelText("Account")).toBeNull();
    fill({ amount: "30" });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: "Waitrose", amountPence: 3000, date: "2026-11-04", accountLabel: "Monzo" }));
  });

  it("has Repeat with Date but no Add another; an unchanged Repeat isn't sent (B10)", async () => {
    renderEdit();
    expect(screen.getByRole("button", { name: "Repeat Never" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add another" })).toBeNull();
    await submit();
    expect(save.mock.calls[0][0]).not.toHaveProperty("repeat");
  });

  it("Repeat opens the same sheet as adding (C8) and sends the choice with the save (B10, B10q)", async () => {
    renderEdit();
    openRow("Repeat");
    const sheet = screen.getByRole("dialog", { name: "Repeat" });
    expect(sheet).toHaveTextContent("The app adds it for you on these dates. You can change or stop it in Recurring.");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Monthly" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Repeat Every month" })).toBeInTheDocument();
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ repeat: "monthly" }));
  });

  it("a recurring payment shows how often it repeats (B10q), and Never sends null", async () => {
    renderEdit({ recurring: true, initialRepeat: "monthly" });
    openRow("Repeat");
    const sheet = screen.getByRole("dialog", { name: "Repeat" });
    expect(within(sheet).getByRole("radio", { name: "Monthly" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(sheet).getByRole("radio", { name: "Never" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ repeat: null }));
  });

  it("Delete asks nothing (R131): it deletes, keeps the toast for the screen it goes back to, and goes back (B1d)", async () => {
    window.sessionStorage.clear();
    remove.mockResolvedValue({ deleted: { transaction: { id: "t1" } } });
    renderEdit();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/expenses");
    // Kept for the screen it goes back to, and only that one (B1d).
    expect(takeExpenseToast("/budget")).toBeNull();
    remove.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    });
    expect(takeExpenseToast("/expenses")).toEqual({
      kind: "deleted",
      name: "Waitrose",
      amountPence: 1250,
      date: "2026-11-04",
      categoryName: "Groceries",
      deleted: { transaction: { id: "t1" } },
    });
  });

  it("a delete that fails stays on the form and says why", async () => {
    remove.mockResolvedValue({ error: "This expense no longer exists." });
    renderEdit();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("This expense no longer exists.");
    expect(push).not.toHaveBeenCalled();
  });

  it('shows "Deleting…" while deleting, leaving Save alone', async () => {
    // Held, then let go at the end: a promise left pending would hold every later test's async transition open.
    let finish: (v: undefined) => void = () => {};
    remove.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderEdit();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    });
    expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    await act(async () => finish(undefined));
  });

  describe("a payment of a recurring rule", () => {
    it("asks which payments a changed amount applies to, and saves only from a choice", async () => {
      renderEdit({ recurring: true });
      fill({ amount: "12.99" });
      await submit();
      const sheet = screen.getByRole("dialog", { name: "Change the amount for Waitrose?" });
      fireEvent.keyDown(document, { key: "Escape" });
      expect(save).not.toHaveBeenCalled();
      await submit();
      await act(async () => {
        fireEvent.click(within(screen.getByRole("dialog", { name: /^Change the amount/ })).getByRole("button", { name: "This and future payments" }));
      });
      expect(sheet).not.toBeInTheDocument();
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ amountPence: 1299, amountScope: "this_and_future" }));
    });

    it("Just this payment saves the new amount for this payment only", async () => {
      renderEdit({ recurring: true });
      fill({ amount: "12.99" });
      await submit();
      await act(async () => {
        fireEvent.click(within(screen.getByRole("dialog", { name: /^Change the amount/ })).getByRole("button", { name: "Just this payment" }));
      });
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ amountPence: 1299, amountScope: "this" }));
    });

    it("doesn't ask when only other fields change, and has no Paid with", async () => {
      renderEdit({ recurring: true, cashSources: { THB: [] } });
      fireEvent.change(screen.getByLabelText("Note (optional)"), { target: { value: "family plan" } });
      await submit();
      expect(save).toHaveBeenCalledWith(expect.not.objectContaining({ amountScope: expect.anything() }));
      expect(screen.queryByRole("button", { name: /^Paid with/ })).toBeNull();
    });

    it("one added on its due day says so in a grey line under the amount, and asks nothing (R38a, B10q)", () => {
      renderEdit({ recurring: true, automatic: true });
      const line = screen.getByText("Added automatically on its due day");
      expect(line.closest("[data-automatic]")).toHaveClass("justify-center", "text-muted");
      expect(line.closest("[data-automatic]")!.querySelector("svg")!.getAttribute("class")).toContain("lucide-repeat");
      expect(screen.queryByRole("button", { name: /check|Confirm/i })).toBeNull();
      expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
    });
  });
});

describe("ExpenseForm: paid with cash", () => {
  const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const full = { id: A, date: "2026-11-20", createdAt: "2026-11-20T08:00:00Z", localAmount: 500000, homeAmount: 11000, leftLocal: 500000, leftHome: 11000 };
  const FUND = [{ id: "ffffffff-ffff-4fff-8fff-ffffffffffff", name: "Holiday" }];
  const THAILAND = { id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", name: "Thailand", startDate: "2026-11-18", endDate: "2026-11-28" };

  function renderCash(cashSources: Record<string, (typeof full)[]>) {
    return render(
      <ExpenseForm categories={categories} funds={FUND} trips={[THAILAND]} today={TODAY} initial={newExpenseValues({ category: RENT }, categories, TODAY)} returnTo="/budget" save={save} cashSources={cashSources} />,
    );
  }
  const paidWith = () => screen.getByRole("radiogroup", { name: "Paid with" });
  const pick = (name: "Card" | "Cash") => fireEvent.click(within(paidWith()).getByRole("radio", { name }));
  const payCash = () => pick("Cash");
  const jpy = { ...full, id: B, date: "2026-11-10" };

  it("lists cash currencies newest withdrawal first", () => {
    renderCash({ JPY: [jpy], THB: [full] });
    openRow("Paid with");
    const sheet = screen.getByRole("dialog", { name: "Paid with" });
    expect(within(sheet).getAllByRole("radio").map((r) => r.textContent)).toEqual(["Card", "Cash · THB", "Cash · JPY"]);
  });

  it("prices cash from the withdrawal's rate, hides Paid from and Repeat, and sends the local amount", async () => {
    renderCash({ THB: [full] });
    expect(within(paidWith()).getByRole("radio", { name: "Card" })).toHaveAttribute("aria-checked", "true");
    payCash();
    expect(within(paidWith()).getByRole("radio", { name: "Cash" })).toHaveAttribute("aria-checked", "true");
    expect(screen.queryByRole("button", { name: /^Paid from/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Repeat/ })).toBeNull();
    fill({ amount: "200", name: "Lunch" });
    expect(screen.getByText("≈ £4.40 at £1 = 45.45 THB")).toBeInTheDocument();
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ paidWith: "cash", cash: { currency: "THB", amount: 20000 }, fundId: null }));
    expect(save.mock.calls[0][0]).not.toHaveProperty("repeat");
  });

  it("in zh-TW, Taiwan cash reads NT$ in the amount and in what is left, never a bare $", () => {
    const twd = { ...full, localAmount: 500000, leftLocal: 500000, homeAmount: 12500, leftHome: 12500 };
    render(
      <I18nProvider locale="zh-TW" currency="GBP">
        <ExpenseForm categories={categories} funds={FUND} trips={[THAILAND]} today={TODAY} initial={newExpenseValues({ category: RENT }, categories, TODAY)} returnTo="/budget" save={save} cashSources={{ TWD: [twd] }} />
      </I18nProvider>,
    );
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "付款方式" })).getByRole("radio", { name: "現金" }));
    const hero = screen.getAllByRole("textbox")[0];
    expect(hero).toHaveAttribute("placeholder", "NT$0");
    fireEvent.change(hero, { target: { value: "NT$350" } });
    expect(hero).toHaveValue("NT$350");
    expect(document.body.textContent).not.toMatch(/(^|[^T])\$\d/);
    // Past what's left, the error names the cash in NT$ (formatLocal).
    fireEvent.change(hero, { target: { value: "6000" } });
    expect(document.body.textContent).toContain("NT$5,000");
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

  it("with no cash left, Paid with Cash points to Take out cash, and saving says why", async () => {
    renderCash({ THB: [{ ...full, leftLocal: 0, leftHome: 0 }] });
    payCash();
    expect(screen.getByText("No cash to spend yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Take out cash" })).toHaveAttribute("href", "/expenses/cash/new");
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

  it("keeps Paid with Cash when the date moves off the trip, so the cash choice can't be hidden", () => {
    renderCash({ THB: [full] });
    payCash();
    openRow("Date");
    const sheet = screen.getByRole("dialog", { name: "Date" });
    fireEvent.click(within(sheet).getByRole("button", { name: /\b10 Nov/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: /^Date .*10 Nov/ })).toBeInTheDocument();
    expect(within(paidWith()).getByRole("radio", { name: "Cash" })).toHaveAttribute("aria-checked", "true");
  });

  it("sits right after the amount, before Name", () => {
    renderCash({ THB: [full] });
    expect(amount().compareDocumentPosition(paidWith()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(paidWith().compareDocumentPosition(screen.getByRole("textbox", { name: "Name" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps the number you typed when you switch, both ways", async () => {
    renderCash({ THB: [full] });
    fill({ amount: "200", name: "Lunch" });
    pick("Cash");
    expect(amount()).toHaveValue("฿200");
    fill({ amount: "250" });
    pick("Card");
    expect(amount()).toHaveValue("£250");
    pick("Cash");
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ paidWith: "cash", cash: { currency: "THB", amount: 25000 } }));
  });

  it("what it costs takes the place of Tap to change, so the switch doesn't move under your finger", () => {
    renderCash({ THB: [full] });
    fill({ amount: "200" });
    expect(screen.getByText("Tap to change")).toBeInTheDocument();
    payCash();
    expect(screen.queryByText("Tap to change")).toBeNull();
    expect(amount()).toHaveAccessibleDescription("≈ £4.40 at £1 = 45.45 THB");
  });

  it("with two currencies in hand it is one pill that opens the list", () => {
    renderCash({ JPY: [jpy], THB: [full] });
    expect(screen.queryByRole("radiogroup", { name: "Paid with" })).toBeNull();
    fill({ amount: "300" });
    expect(screen.getByRole("button", { name: "Paid with Card" })).toHaveAttribute("aria-haspopup", "dialog");
    openRow("Paid with");
    const sheet = screen.getByRole("dialog", { name: "Paid with" });
    fireEvent.click(within(sheet).getByRole("radio", { name: "Cash · JPY" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Paid with Cash · JPY" })).toBeInTheDocument();
    expect(amount()).toHaveValue("¥300");
  });

  it("at home there is no Paid with, even with cash in hand (C2, R27)", () => {
    render(<ExpenseForm categories={categories} funds={FUND} today={TODAY} initial={newExpenseValues({ category: RENT }, categories, TODAY)} returnTo="/budget" save={save} cashSources={{ THB: [full] }} />);
    expect(screen.queryByRole("radiogroup", { name: "Paid with" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Paid with/ })).toBeNull();
  });
});

describe("Add another (C9)", () => {
  const addAnother = vi.fn();
  const undo = vi.fn();
  beforeEach(() => {
    addAnother.mockReset().mockResolvedValue({ saved: { id: "t9", safePerDayPence: 20268, until: "2026-12-23" } });
    undo.mockReset().mockResolvedValue({});
  });
  const renderAdd = () =>
    render(
      <ExpenseForm categories={categories} funds={[]} today={TODAY} initial={newExpenseValues({ category: GROCERIES }, categories, TODAY)} returnTo="/budget" save={save} addAnother={addAnother} undo={undo} />,
    );

  it("saves, clears the amount and name, keeps the category and date, and says what is left a day", async () => {
    renderAdd();
    fill({ amount: "4.50", name: "Coffee" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    });
    expect(addAnother).toHaveBeenCalledWith(expect.objectContaining({ name: "Coffee", amountPence: 450, category: { id: GROCERIES } }));
    expect(save).not.toHaveBeenCalled();
    const toast = screen.getByRole("status");
    expect(toast).toHaveTextContent("Saved · £4.50 · Groceries");
    expect(toast).toHaveTextContent("£202.68 a day left until 23 Dec");
    expect(amount()).toHaveValue("");
    expect(screen.getByLabelText("Name")).toHaveValue("");
    expect(pill("Groceries")).toHaveAttribute("aria-pressed", "true");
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
    // C9: Undo closes the toast and you are typing the amount again.
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText("Coffee removed")).toBeNull();
    expect(amount()).toHaveFocus();
  });

  it("the toast sits in the flow above the buttons, not over them (C9)", async () => {
    renderAdd();
    fill({ amount: "4.50", name: "Coffee" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    });
    const toast = screen.getByRole("status");
    expect(toast).not.toHaveClass("fixed");
    expect(toast.compareDocumentPosition(screen.getByRole("button", { name: "Add another" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("each Add another shows its own toast, even with the same words after the last one went", async () => {
    addAnother.mockResolvedValueOnce({ saved: { id: "t9", safePerDayPence: 20268, until: "2026-12-23" } }).mockResolvedValueOnce({ saved: { id: "t10", safePerDayPence: 20268, until: "2026-12-23" } });
    renderAdd();
    fill({ amount: "4.50", name: "Coffee" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    });
    fireEvent.keyDown(screen.getByRole("status"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByText("Saved · £4.50 · Groceries")).toBeNull());
    fill({ amount: "4.50", name: "Coffee" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add another" }));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Saved · £4.50 · Groceries");
  });
});

describe("Which debt? (step 4)", () => {
  const DEBTS = "55555555-5555-4555-8555-555555555555";
  const CARD = "66666666-6666-4666-8666-666666666666";
  const MUM = "77777777-7777-4777-8777-777777777777";
  const withDebts = [...categories, { id: DEBTS, name: "Debts", kind: "need" as const }];
  const debts = [
    { id: CARD, name: "Credit card", leftPence: 98000 },
    { id: MUM, name: "Owe Mum", leftPence: 30000 },
  ];
  const renderWith = (initial = newExpenseValues({ category: DEBTS }, withDebts, TODAY)) =>
    render(<ExpenseForm categories={withDebts} funds={[]} debts={debts} today={TODAY} initial={initial} returnTo="/budget" save={save} />);
  function pickDebt(name: string) {
    fireEvent.click(within(screen.getByRole("group", { name: "Which debt?" })).getByRole("button", { name }));
  }

  it("asks which debt in the Debts category with pills (G4), says what it does in a tip, and sends the pick", async () => {
    renderWith({ ...newExpenseValues({ category: DEBTS }, withDebts, TODAY), debtId: CARD });
    const group = screen.getByRole("group", { name: "Which debt?" });
    expect(within(group).getAllByRole("button").map((r) => r.textContent)).toEqual(["Credit card", "Owe Mum", "None"]);
    expect(within(group).getByRole("button", { name: "Credit card" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "Credit card" })).toHaveClass("h-pill", "bg-accent-tint");
    fill({ amount: "100", name: "Card payment" });
    // G4 draws the plain tip: brand tint, no edge (Task 14).
    expect(screen.getByText("Counts in your Debts budget and brings Credit card down to £880 left.").closest(".bg-accent-tint")).not.toHaveClass("border");
    pickDebt("None");
    expect(screen.getByText("Counts in your Debts budget. No debt changes.")).toBeTruthy();
    pickDebt("Owe Mum");
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ debtId: MUM }));
  });

  it("says when a payment pays a debt off", () => {
    renderWith({ ...newExpenseValues({ category: DEBTS }, withDebts, TODAY), debtId: CARD });
    fill({ amount: "980" });
    expect(screen.getByText("Counts in your Debts budget and pays off Credit card.")).toBeTruthy();
  });

  it("isn't asked in other categories, and sends nothing then", async () => {
    renderWith(newExpenseValues({ category: GROCERIES }, withDebts, TODAY));
    expect(screen.queryByRole("group", { name: "Which debt?" })).toBeNull();
    fill({ amount: "5", name: "Tesco" });
    await submit();
    expect(save.mock.calls[0][0]).not.toHaveProperty("debtId");
  });
});

describe("ExpenseForm: a manual expense that is a recurring payment (C2n, R133)", () => {
  const netflix = { ruleId: "r-netflix", name: "Netflix", categoryId: RENT, frequency: "monthly" as const, date: "2026-11-23", pence: 1099 };
  function renderWithDue(extra: Partial<Parameters<typeof ExpenseForm>[0]> = {}) {
    render(
      <ExpenseForm
        categories={categories}
        funds={[]}
        today={TODAY}
        initial={newExpenseValues({}, categories, TODAY)}
        returnTo="/expenses"
        save={save}
        due={[netflix]}
        {...extra}
      />,
    );
  }
  const tip = () => screen.queryByText(/This is your Netflix payment due/);

  it("says so under Name once the name and amount match, and saves it as that payment", async () => {
    renderWithDue();
    fill({ name: "Netflix" });
    expect(tip()).toBeNull();
    fill({ amount: "10.99", category: RENT });
    expect(tip()).toHaveTextContent("This is your Netflix payment due Mon 23 Nov, so it won’t be added again.");
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ countsAs: { ruleId: "r-netflix", date: "2026-11-23" } }));
  });

  it("It's a different payment keeps both: the tip goes and the save is a plain expense", async () => {
    renderWithDue();
    fill({ name: "Netflix", amount: "10.99", category: RENT });
    fireEvent.click(screen.getByRole("button", { name: "It’s a different payment" }));
    expect(tip()).toBeNull();
    await submit();
    expect(save.mock.calls[0][0]).not.toHaveProperty("countsAs");
  });

  it("no tip past 10% of the amount, or more than 2 days from the due date", () => {
    renderWithDue();
    fill({ name: "Netflix", amount: "12.50" });
    expect(tip()).toBeNull();
    fill({ amount: "10.99" });
    expect(tip()).not.toBeNull();
    cleanupAndRender({ ...netflix, date: "2026-11-24" });
    fill({ name: "Netflix", amount: "10.99" });
    expect(tip()).toBeNull();
  });

  function cleanupAndRender(due: typeof netflix) {
    document.body.innerHTML = "";
    renderWithDue({ due: [due] });
  }

  it("never with Repeat on (that makes a new recurring payment)", () => {
    renderWithDue();
    fill({ name: "Netflix", amount: "10.99" });
    openRow("Repeat");
    fireEvent.click(within(screen.getByRole("dialog", { name: "Repeat" })).getByRole("radio", { name: "Monthly" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Repeat" })).getByRole("button", { name: "Done" }));
    expect(tip()).toBeNull();
  });
});

describe("ExpenseForm: a trip's pot that can't pay", () => {
  const POT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const TAIWAN = { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", name: "Taiwan", startDate: "2026-11-18", endDate: "2026-11-28", fundId: POT };

  function renderTrip(potPence: number, initial = newExpenseValues({ category: RENT }, categories, TODAY), extra = {}) {
    return render(
      <ExpenseForm
        categories={categories}
        funds={[{ id: POT, name: "Taiwan", balancePence: potPence }]}
        trips={[TAIWAN]}
        today={TODAY}
        initial={initial}
        returnTo="/budget"
        save={save}
        {...extra}
      />,
    );
  }

  it("pays from Spending money, not an empty trip pot", async () => {
    renderTrip(0);
    fill({ amount: "131", name: "Camping gear" });
    expect(screen.getByRole("button", { name: "Paid from Spending money" })).toBeInTheDocument();
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fundId: null }));
  });

  it("still pays from the trip's pot when it holds enough", async () => {
    renderTrip(20000);
    fill({ amount: "131", name: "Camping gear" });
    expect(screen.getByRole("button", { name: "Paid from Taiwan" })).toBeInTheDocument();
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fundId: POT }));
  });

  it("falls back to Spending money once the amount is more than the pot holds", () => {
    renderTrip(5000);
    fill({ amount: "20", name: "Lunch" });
    expect(screen.getByRole("button", { name: "Paid from Taiwan" })).toBeInTheDocument();
    fill({ amount: "131" });
    expect(screen.getByRole("button", { name: "Paid from Spending money" })).toBeInTheDocument();
  });

  it("won't save a pot picked by hand that holds too little, and says how much it holds", async () => {
    renderTrip(0);
    fill({ amount: "131", name: "Camping gear" });
    openRow("Paid from");
    const sheet = screen.getByRole("dialog", { name: "Paid from" });
    fireEvent.click(within(sheet).getByRole("radio", { name: /Taiwan/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    await submit();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByText("Taiwan holds £0.00. Choose Spending money, or add money to Taiwan first.")).toBeInTheDocument();
  });

  it("lets an expense already paid from the pot keep its amount (its own money counts)", async () => {
    const initial = { ...newExpenseValues({ category: RENT }, categories, TODAY), name: "Camping gear", amountText: "131.00", fundId: POT };
    renderTrip(0, initial, { remove });
    await submit();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ fundId: POT }));
  });
});
