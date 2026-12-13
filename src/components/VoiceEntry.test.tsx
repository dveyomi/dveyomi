import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({ readVoiceAction: vi.fn(), saveVoiceEntriesAction: vi.fn() }));
vi.mock("@/app/(app)/expenses/actions", () => actions);

import { VoiceEntry } from "./VoiceEntry";

const categories = [
  { id: "eat", name: "Eating out", kind: "want" as const },
  { id: "groc", name: "Grocery", kind: "need" as const },
];
const potato = { name: "Sweet potato", paidWith: "cash", currency: "TWD", amount: 3500, categoryId: "eat", date: "2026-12-12" };
const game = { name: "Hammer game", paidWith: "cash", currency: "TWD", amount: 20000, categoryId: "eat", date: "2026-12-12" };
const props = { categories, cashCurrencies: ["TWD"], enabled: true, today: "2026-12-13" };

beforeEach(() => {
  actions.readVoiceAction.mockReset().mockResolvedValue({ entries: [potato, game] });
  actions.saveVoiceEntriesAction.mockReset().mockResolvedValue(undefined);
});

async function readText(text = "sweet potato 35, hammer game 200") {
  fireEvent.change(screen.getByLabelText("What you spent"), { target: { value: text } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Read my expenses" }));
  });
}

describe("VoiceEntry", () => {
  it("says what it will assume in one plain line, with no chips that look tappable", () => {
    const { unmount } = render(<VoiceEntry {...props} />);
    expect(screen.getByLabelText("What you spent")).toHaveAccessibleDescription(
      "Tap the mic on your keyboard and talk, or type. NT$ amounts are cash and £ are card; dates are today unless you say another day.",
    );
    expect(screen.queryByText("Today")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
    unmount();
    render(<VoiceEntry {...props} enabled={false} />);
    expect(screen.getByText(/Voice isn't set up yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Read my expenses" })).toBeDisabled();
  });

  it("lists what it found, each ticked, with a total, and saves the ticked ones", async () => {
    render(<VoiceEntry {...props} />);
    await readText();
    expect(actions.readVoiceAction).toHaveBeenCalledWith("sweet potato 35, hammer game 200");
    const list = screen.getByRole("list", { name: "Check the expenses" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Check 2 expenses" })).toBeInTheDocument();
    expect(screen.getByText("NT$235")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /Include Hammer game/ }));
    expect(screen.getByText("NT$35", { selector: ".text-title" })).toBeInTheDocument();
    fireEvent.click(within(list).getByRole("button", { name: /Sweet potato/ }));
    const sheet = screen.getByRole("dialog", { name: "Change this expense" });
    fireEvent.change(within(sheet).getByLabelText("Name"), { target: { value: "Roast sweet potato" } });
    fireEvent.change(within(sheet).getByLabelText("Category"), { target: { value: "groc" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save 1 expense" }));
    });
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([{ ...potato, name: "Roast sweet potato", categoryId: "groc" }]);
  });

  it("shows the date the entries are on, and moves them all to another day at once", async () => {
    actions.readVoiceAction.mockResolvedValue({ entries: [{ ...potato, date: "2026-12-13" }, { ...game, date: "2026-12-13" }] });
    render(<VoiceEntry {...props} />);
    await readText();
    const all = screen.getByLabelText("Date for all");
    expect(all.closest("div")).toHaveTextContent("Today, 13 Dec");
    fireEvent.change(all, { target: { value: "2026-12-12" } });
    expect(all.closest("div")).toHaveTextContent("Yesterday, 12 Dec");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save 2 expenses" }));
    });
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Sweet potato", date: "2026-12-12" }),
      expect.objectContaining({ name: "Hammer game", date: "2026-12-12" }),
    ]);
  });

  it("changes one entry's date from its sheet, and then shows each row's date", async () => {
    render(<VoiceEntry {...props} />);
    await readText();
    const list = screen.getByRole("list", { name: "Check the expenses" });
    fireEvent.click(within(list).getByRole("button", { name: /Hammer game/ }));
    const sheet = screen.getByRole("dialog", { name: "Change this expense" });
    fireEvent.change(within(sheet).getByLabelText("Date"), { target: { value: "2026-12-11" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByLabelText("Date for all").closest("div")).toHaveTextContent("2 dates");
    expect(within(list).getByRole("button", { name: /Hammer game/ })).toHaveTextContent("Fri 11 Dec");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save 2 expenses" }));
    });
    expect(actions.saveVoiceEntriesAction).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Sweet potato", date: "2026-12-12" }),
      expect.objectContaining({ name: "Hammer game", date: "2026-12-11" }),
    ]);
  });

  it("shows the reader's error, and a failed save names the entry", async () => {
    actions.readVoiceAction.mockResolvedValueOnce({ error: "We couldn't find any purchases" });
    render(<VoiceEntry {...props} />);
    await readText("hello");
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't find any purchases");
    await readText();
    actions.saveVoiceEntriesAction.mockResolvedValue({ error: "Choose a category.", index: 1, saved: 1 });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save 2 expenses" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Hammer game: Choose a category. 1 saved before this one.");
  });

  it("flags cash in a currency with none taken out", async () => {
    actions.readVoiceAction.mockResolvedValue({ entries: [{ ...potato, currency: "EUR", amount: 200 }] });
    render(<VoiceEntry {...props} />);
    await readText();
    expect(screen.getByText("No EUR cash taken out yet")).toBeInTheDocument();
  });
});
