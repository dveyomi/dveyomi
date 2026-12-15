import { describe, expect, it } from "vitest";
import * as ds from "./index";
import * as ui from "@/components/ui";

describe("ds index", () => {
  it("exports the part 1 set", () => {
    for (const name of ["Button", "IconButton", "Fab", "SegmentedControl", "CategoryPill", "Chip", "Switch", "Radio", "Checkbox", "Tip", "Toast", "Tooltip", "Icon", "iconNames", "Money", "focusRing"]) {
      expect(ds, name).toHaveProperty(name);
    }
  });

  it("ui re-exports the moved Icon and Money from ds until Task 14", () => {
    expect(ui.Icon).toBe(ds.Icon);
    expect(ui.Money).toBe(ds.Money);
    expect(ui.iconNames).toBe(ds.iconNames);
  });
});
