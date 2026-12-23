import type { ReactNode } from "react";
import { ScreenHeader } from "@/components/ds";

/** The frame shared by Take out cash and a withdrawal's edit page (H3-14): Close and the title, then the form. */
export async function WithdrawalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col gap-4 px-4 py-4 md:py-8">
      <ScreenHeader kind="close" title={title} />
      {children}
    </div>
  );
}
