import { describe, expect, it } from "vitest";
import { NameTakenError } from "@/lib/data/budgetEdit";
import { FundShortError } from "@/lib/data/funds";
import { LeftoverChangedError, SplitChoiceError, UndoRefusedError } from "@/lib/data/review";
import { StopOverlapError, TripCostLinkedError, TripOverlapError } from "@/lib/data/trips";
import { localizeError } from "./errors";
import { DEFAULT_I18N, makeI18n } from "./format";

const zh = makeI18n("zh-TW", "TWD");

describe("localizeError", () => {
  it("keeps the English message in English", () => {
    const e = new NameTakenError("Rent");
    expect(localizeError(e, DEFAULT_I18N)).toBe(e.message);
  });

  it("rebuilds messages in Chinese, with names, months, dates and amounts", () => {
    expect(localizeError(new NameTakenError("房租"), zh)).toBe("你已經有一個叫「房租」的類別了。");
    expect(localizeError(new FundShortError("旅遊", 125000), zh)).toBe("「旅遊」只有 NT$1,250。");
    expect(localizeError(new LeftoverChangedError("October", "2026-10-25"), zh)).toBe("你回顧時10月的金額有變動。請確認新的金額後再試一次。");
    expect(localizeError(new TripOverlapError({ name: "台北", startDate: "2026-12-01", endDate: "2026-12-15" }), zh)).toBe(
      "這些日期和你的旅程「台北」（2026年12月1日 – 12月15日）重疊了。旅程不能重疊。",
    );
    expect(localizeError(new StopOverlapError("清邁"), zh)).toBe("這些日期和清邁重疊了。請選其他日期，或先移除清邁。");
    expect(localizeError(new StopOverlapError("Chiang Mai"), DEFAULT_I18N)).toBe("These dates overlap Chiang Mai. Pick other dates, or remove Chiang Mai first.");
  });

  it("words the split and undo refusals in both languages", () => {
    expect(localizeError(new SplitChoiceError(), DEFAULT_I18N)).toBe(new SplitChoiceError().message);
    expect(localizeError(new UndoRefusedError(), DEFAULT_I18N)).toBe(new UndoRefusedError().message);
    expect(localizeError(new SplitChoiceError(), zh)).toBe("金額加起來必須等於剩下的錢，每個基金只能出現一次。");
    expect(localizeError(new UndoRefusedError(), zh)).toBe("這次回顧已經不能復原了。");
  });

  it("words a trip cost already paid with an expense in both languages", () => {
    expect(localizeError(new TripCostLinkedError(), DEFAULT_I18N)).toBe(new TripCostLinkedError().message);
    expect(localizeError(new TripCostLinkedError(), zh)).toBe("這筆已付，已記入支出。");
  });

  it("falls back to the error's own message for anything unknown", () => {
    expect(localizeError(new Error("boom"), zh)).toBe("boom");
  });
});
