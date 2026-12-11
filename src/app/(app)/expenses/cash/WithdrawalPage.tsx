import { getServerI18n } from "@/i18n/server";
import type { ReactNode } from "react";
import { ButtonLink, Card } from "@/components/ui";

/** The frame shared by Take out cash and a withdrawal's edit page. */
export async function WithdrawalPage({ title, children }: { title: string; children: ReactNode }) {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:mx-0 md:max-w-xl md:p-8">
      <div className="flex flex-col items-start gap-2">
        <ButtonLink href="/expenses/cash" variant="ghost" icon="chevron-left">
          {m.cash.title}
        </ButtonLink>
        <h1 className="text-title font-semibold text-text">{title}</h1>
      </div>
      <Card className="md:p-6">{children}</Card>
    </div>
  );
}
