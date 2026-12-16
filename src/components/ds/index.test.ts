import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as ds from "./index";
import * as ui from "@/components/ui";

describe("ds index", () => {
  it("exports the part 1 set", () => {
    for (const name of ["Button", "IconButton", "Fab", "SegmentedControl", "CategoryPill", "Chip", "Switch", "Radio", "Checkbox", "Tip", "Toast", "Tooltip", "Icon", "iconNames", "Money", "focusRing"]) {
      expect(ds, name).toHaveProperty(name);
    }
  });

  it("exports the part 2 set", () => {
    for (const name of ["SummaryCard", "ListRow", "ExpenseRow", "DayHeader", "PickerRow", "TextInput", "ProgressBar", "QuestionCard", "LeftoverLine", "LeftoverRow", "TripTag", "BannerCard", "ScreenHeader", "BottomNav", "BottomSheet", "DatePickerSheet", "ListPickerSheet", "AddMenu", "IconCircle", "Skeleton", "SkeletonGroup"]) {
      expect(ds, name).toHaveProperty(name);
    }
  });

  it("ui re-exports the moved Icon and Money from ds until Task 14", () => {
    expect(ui.Icon).toBe(ds.Icon);
    expect(ui.Money).toBe(ds.Money);
    expect(ui.iconNames).toBe(ds.iconNames);
  });

  it("no ds component imports from src/components/ui", () => {
    const files = readdirSync(import.meta.dirname).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const found = files.filter((f) => /from "(?:@\/components\/ui|\.\.\/ui)/.test(readFileSync(path.join(import.meta.dirname, f), "utf8")));
    expect(found).toEqual([]);
  });
});
