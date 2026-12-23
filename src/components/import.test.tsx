import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  findDuplicatesAction: vi.fn(),
  importAction: vi.fn(),
  undoImportAction: vi.fn(),
}));
const router = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("@/app/(app)/settings/import/actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { ImportWizard } from "./ImportWizard";
import { RecentImports } from "./RecentImports";

const GROCERIES = "11111111-1111-4111-8111-111111111111";
const EATING_OUT = "22222222-2222-4222-8222-222222222222";
const categories = [
  { id: GROCERIES, name: "Groceries", kind: "need" as const, icon: null, colour: null },
  { id: EATING_OUT, name: "Eating out", kind: "want" as const, icon: null, colour: null },
];

/** A UK bank export: negative = money out, DD/MM/YYYY, a credit, a duplicate of a recorded Tesco, one bad date. */
const BANK = [
  "Date,Description,Amount,Balance",
  "05/11/2026,TESCO STORES 2041,-12.50,1000.00",
  "06/11/2026,PRET A MANGER,-4.99,995.01",
  "07/11/2026,SALARY ACME LTD,2500.00,3495.01",
  "32/11/2026,COSTA,-3.10,3491.91",
  '08/11/2026,"WAGAMAMA, LONDON",-23.40,3468.51',
].join("\r\n");

const csv = (text: string, name = "statement.csv") => new File([text], name, { type: "text/csv" });

async function upload(file: File) {
  const input = screen.getByLabelText("Bank statement (CSV or Excel)");
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } });
  });
}

function show(lastByName: Record<string, string> = {}) {
  render(<ImportWizard categories={categories} today="2026-11-21" lastByName={lastByName} />);
}

/** Choosing the file shows the columns and the preview on one screen (C16). */
async function toPreview(text = BANK) {
  show();
  await upload(csv(text));
  await screen.findByRole("heading", { name: "Preview" });
}

const importButton = () => screen.getByRole("button", { name: /^Import \d+ expenses?$/ });

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockReset();
  router.refresh.mockReset();
  actions.findDuplicatesAction.mockResolvedValue({ duplicates: [{ index: 0, label: "Looks like your Tesco" }] });
  actions.importAction.mockResolvedValue({ batchId: "b1", inserted: 2 });
});

describe("ImportWizard (C16)", () => {
  it("starts with a file to choose", () => {
    show();
    expect(screen.getByRole("button", { name: "Choose a file" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Preview" })).toBeNull();
  });

  it("shows the file, the columns it guessed, and the rows on one screen", async () => {
    await toPreview();
    expect(screen.getByText("statement.csv")).toBeInTheDocument();
    expect(screen.getByText("5 rows · 5–8 Nov")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();
    const columns = screen.getByRole("region", { name: "Match the columns" });
    expect(within(columns).getByRole("button", { name: "Date Date" })).toBeInTheDocument();
    expect(within(columns).getByRole("button", { name: "Name Description" })).toBeInTheDocument();
    expect(within(columns).getByRole("button", { name: "Amount Amount" })).toBeInTheDocument();
    expect(within(columns).getByRole("button", { name: "Dates written as DD/MM/YYYY" })).toBeInTheDocument();
    expect(within(columns).getByRole("button", { name: "Spending shows as Minus numbers" })).toBeInTheDocument();
    expect(screen.getByText("We found 3 expenses. Untick any you don't want, and check the categories.")).toBeInTheDocument();
  });

  it("suggests each row's category, and a row with none starts unticked with Pick a category", async () => {
    await toPreview();
    expect(actions.findDuplicatesAction).toHaveBeenCalledWith([
      { row: 2, date: "2026-11-05", amountPence: 1250, name: "TESCO STORES 2041" },
      { row: 3, date: "2026-11-06", amountPence: 499, name: "PRET A MANGER" },
      { row: 6, date: "2026-11-08", amountPence: 2340, name: "WAGAMAMA, LONDON" },
    ]);
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(within(preview).getByText("Eating out · Suggested")).toBeInTheDocument();
    expect(within(preview).getByText("Pick a category")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Import PRET A MANGER" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" })).not.toBeChecked();
    expect(within(preview).getByText("Fri 6 Nov")).toBeInTheDocument();
  });

  it("starts a duplicate unticked and says it will be skipped; lists errors and credits", async () => {
    await toPreview();
    expect(screen.getByRole("checkbox", { name: "Import TESCO STORES 2041" })).not.toBeChecked();
    expect(screen.getByText("Looks like your Tesco")).toBeInTheDocument();
    expect(screen.getByText("1 row is already in Pocket, so it'll be skipped.")).toBeInTheDocument();
    expect(screen.getByText(/Row 5: Date “32\/11\/2026” isn’t a real DD\/MM\/YYYY date/)).toBeInTheDocument();
    expect(screen.getByText(/Credits aren’t imported/)).toHaveTextContent("1 row of money in");
    expect(importButton()).toHaveAccessibleName("Import 1 expense");
  });

  it("uses the category last used for a name", async () => {
    show({ "wagamama, london": EATING_OUT });
    await upload(csv(BANK));
    await screen.findByRole("heading", { name: "Preview" });
    expect(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" })).toBeChecked();
  });

  it("ticking a row with no category asks for one, and picking it ticks the row", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" }));
    const sheet = await screen.findByRole("dialog", { name: "Category for WAGAMAMA, LONDON" });
    expect(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" })).not.toBeChecked();
    fireEvent.click(within(sheet).getByRole("radio", { name: /Eating out/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" })).toBeChecked();
    expect(importButton()).toHaveAccessibleName("Import 2 expenses");
  });

  it("saves nothing until Import is pressed, then sends only the ticked rows with their categories", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("checkbox", { name: "Import TESCO STORES 2041" }));
    expect(actions.importAction).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(importButton());
    });
    expect(actions.importAction).toHaveBeenCalledTimes(1);
    expect(actions.importAction).toHaveBeenCalledWith({
      filename: "statement.csv",
      categoryId: GROCERIES,
      rows: [
        { row: 2, date: "2026-11-05", amountPence: 1250, name: "TESCO STORES 2041" },
        { row: 3, date: "2026-11-06", amountPence: 499, name: "PRET A MANGER", categoryId: EATING_OUT },
      ],
    });
    expect(await screen.findByRole("heading", { name: "Imported 2 expenses" })).toBeInTheDocument();
  });

  it("changes a row's category from its row", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("button", { name: "Category for PRET A MANGER: Eating out. Change" }));
    const sheet = await screen.findByRole("dialog");
    fireEvent.click(within(sheet).getByRole("radio", { name: /Groceries/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Category for PRET A MANGER: Groceries. Change" })).toBeInTheDocument();
  });

  it("a column picked in its sheet reads the file again", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("button", { name: "Spending shows as Minus numbers" }));
    const sheet = await screen.findByRole("dialog");
    actions.findDuplicatesAction.mockResolvedValue({ duplicates: [] });
    await act(async () => {
      fireEvent.click(within(sheet).getByRole("radio", { name: /Plus numbers/ }));
    });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(await screen.findByRole("checkbox", { name: "Import SALARY ACME LTD" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /PRET/ })).toBeNull();
  });

  it("a setting changed after a category was picked by hand keeps that pick", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" }));
    const pick = await screen.findByRole("dialog", { name: "Category for WAGAMAMA, LONDON" });
    fireEvent.click(within(pick).getByRole("radio", { name: /Eating out/ }));
    fireEvent.click(within(pick).getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Dates written as DD/MM/YYYY" }));
    const sheet = await screen.findByRole("dialog", { name: "Dates written as" });
    await act(async () => {
      fireEvent.click(within(sheet).getByRole("radio", { name: /MM\/DD\/YYYY/ }));
    });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(await screen.findByRole("button", { name: "Category for WAGAMAMA, LONDON: Eating out. Change" })).toBeInTheDocument();
  });

  it("a new file starts from its own suggestions, not the last file's picks", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" }));
    const pick = await screen.findByRole("dialog", { name: "Category for WAGAMAMA, LONDON" });
    fireEvent.click(within(pick).getByRole("radio", { name: /Eating out/ }));
    fireEvent.click(within(pick).getByRole("button", { name: "Done" }));
    await upload(csv(BANK, "again.csv"));
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Import WAGAMAMA, LONDON" })).not.toBeChecked());
  });

  it("says when the same column is picked twice", async () => {
    await toPreview();
    fireEvent.click(screen.getByRole("button", { name: "Name Description" }));
    const sheet = await screen.findByRole("dialog");
    await act(async () => {
      fireEvent.click(within(sheet).getByRole("radio", { name: /^Amount/ }));
    });
    fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a different column for each of date, amount and name.");
    expect(screen.queryByRole("heading", { name: "Preview" })).toBeNull();
  });

  it("shows at most four rows until See all", async () => {
    actions.findDuplicatesAction.mockResolvedValue({ duplicates: [] });
    const rows = Array.from({ length: 6 }, (_, i) => `0${i + 1}/11/2026,PRET ${i + 1},-4.99`);
    await toPreview(["Date,Description,Amount", ...rows].join("\r\n"));
    expect(screen.getAllByRole("checkbox")).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "See all 6" }));
    expect(screen.getAllByRole("checkbox")).toHaveLength(6);
  });

  it("offers nothing to import when every row is already recorded (re-importing the same file)", async () => {
    actions.findDuplicatesAction.mockResolvedValue({
      duplicates: [0, 1, 2].map((index) => ({ index, label: "Looks like your recurring Gym" })),
    });
    await toPreview();
    expect(screen.getByText("3 rows are already in Pocket, so they'll be skipped.")).toBeInTheDocument();
    expect(importButton()).toBeDisabled();
  });

  it("keeps the preview and shows the error when the import fails", async () => {
    actions.importAction.mockResolvedValue({ error: "We couldn't import these expenses. Nothing was saved." });
    await toPreview();
    await act(async () => {
      fireEvent.click(importButton());
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Nothing was saved");
    expect(screen.getByRole("heading", { name: "Preview" })).toBeInTheDocument();
  });

  it("refuses a file over 2 MB and a file with no rows", async () => {
    show();
    await upload(csv("x".repeat(2 * 1024 * 1024 + 1)));
    expect(await screen.findByRole("alert")).toHaveTextContent("over 2 MB");
    await upload(csv("Date,Description,Amount\n"));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("no rows to import"));
  });

  it("refuses a file that isn't a CSV", async () => {
    show();
    await upload(new File(["x"], "statement.pdf", { type: "application/pdf" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a .csv or .xlsx file");
  });
});

describe("ImportWizard: cash withdrawals", () => {
  it("an ATM row starts unticked, pointing to Cash", async () => {
    actions.findDuplicatesAction.mockResolvedValue({ duplicates: [] });
    await toPreview(["Date,Description,Amount", "05/11/2026,ATM WITHDRAWAL BANGKOK,-110.00", "06/11/2026,PRET A MANGER,-4.99"].join("\r\n"));
    expect(screen.getByRole("checkbox", { name: "Import ATM WITHDRAWAL BANGKOK" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Import PRET A MANGER" })).toBeChecked();
    expect(screen.getByText("Looks like a cash withdrawal: add it under Cash with what you got.")).toBeInTheDocument();
  });
});

describe("RecentImports", () => {
  const imports = [{ id: "b1", filename: "november.csv", importedOn: "2026-11-21", rowCount: 42 }];

  it("lists imports and undoes one only after confirming", async () => {
    actions.undoImportAction.mockResolvedValue({ removed: 42 });
    render(<RecentImports imports={imports} />);
    expect(screen.getByText("november.csv")).toBeInTheDocument();
    expect(screen.getByText("21 Nov 2026 · 42 expenses")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo import of november.csv" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(actions.undoImportAction).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Undo import" }));
    });
    expect(actions.undoImportAction).toHaveBeenCalledWith("b1");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("says when there are none", () => {
    render(<RecentImports imports={[]} />);
    expect(screen.getByText("No imports yet")).toBeInTheDocument();
  });
});
