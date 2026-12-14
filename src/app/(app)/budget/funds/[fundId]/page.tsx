import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FundScreen } from "@/components/FundScreen";
import { ButtonLink, Skeleton } from "@/components/ui";
import { loadFunds } from "../load";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.saving.funds) };
}

/** A fund's own screen (board 13c). */
export default async function Page({ params }: PageProps<"/budget/funds/[fundId]">) {
  const { m } = await getServerI18n();
  const { fundId } = await params;
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-6 md:mx-0 md:max-w-2xl md:p-8">
      <div className="flex">
        <ButtonLink href="/budget?tab=saving" variant="ghost" icon="chevron-left">
          {m.budget.title}
        </ButtonLink>
      </div>
      <Suspense fallback={<Skeleton shape="card" />}>
        <Fund fundId={fundId} />
      </Suspense>
    </div>
  );
}

async function Fund({ fundId }: { fundId: string }) {
  const { m } = await getServerI18n();
  const { today, fund } = await loadFunds(fundId);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="truncate text-title font-semibold text-text">{fund!.name}</h1>
        <div className="flex shrink-0 gap-2">
          {fund!.kind === "trip" ? null : (
            <ButtonLink href={`/budget/funds/${fundId}/trip`} variant="ghost" icon="plane">
              {m.trips.turnIntoTrip}
            </ButtonLink>
          )}
          <ButtonLink href={`/budget/funds/${fundId}/edit`} variant="secondary" icon="edit">
            {m.saving.editShort}
          </ButtonLink>
        </div>
      </div>
      <FundScreen fund={fund!} today={today} />
    </>
  );
}
