import { describe, expect, it } from "vitest";
import * as ds from "./index";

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

});
