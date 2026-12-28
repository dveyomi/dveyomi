"use client";

import { useI18n } from "@/i18n/client";
import { CategoryPill, TwoLinePills } from "@/components/ds";

type Category = { id: string; name: string };

/** Voice's Check this one: two lines and More (R43); after More, every category. */
export function CategoryChoice({ pills, chosenId, onChoose, onMore }: { pills: Category[]; chosenId: string | null; onChoose: (id: string) => void; onMore: (() => void) | null }) {
  const v = useI18n().m.voice;
  const pill = (c: Category) => <CategoryPill key={c.id} name={c.name} selected={c.id === chosenId} onClick={() => onChoose(c.id)} />;
  if (!onMore) return <>{pills.map(pill)}</>;
  return <TwoLinePills pills={pills.map((c) => ({ id: c.id, name: c.name, keep: c.id === chosenId, pill: pill(c) }))} lastName={v.moreCategories} last={<CategoryPill name={v.moreCategories} onClick={onMore} />} />;
}
