"use client";

import { Button, ScreenHeader, Skeleton, SkeletonForm } from "@/components/ds";
import { RadioMark } from "@/components/ds/Radio";
import { useI18n } from "@/i18n/client";
import { AccountScreen } from "@/app/(app)/settings/account/AccountScreen";
import { LanguageCurrency } from "@/app/(app)/settings/language/LanguageCurrency";
import { ImportWizard } from "./ImportWizard";
import { LoadingScreen } from "./loadingParts";
import { RowLoading } from "./formLoading";

/** Settings' own screens while they load (R111). */

/** I3 Account: the screen itself, with only the email to wait for. */
export function AccountLoading() {
  const { m } = useI18n();
  return (
    <LoadingScreen kind="back" title={m.prefs.account} backHref="/settings">
      <AccountScreen email={undefined} />
    </LoadingScreen>
  );
}

/** I2 Language and currency: the screen itself, as the app already knows both. */
export function LanguageLoading() {
  const { m, locale, currency } = useI18n();
  return (
    <LoadingScreen kind="back" title={m.prefs.languageCurrency} backHref="/settings">
      <LanguageCurrency language={locale} currency={currency} />
    </LoadingScreen>
  );
}

/** I6 Budget dates: the three ways to be paid, with none picked until yours is known. */
export function DatesLoading() {
  const { m } = useI18n();
  const p = m.prefs;
  const titles = [p.scheduleTitle.monthly_date, p.scheduleTitle.last_working_day, p.scheduleTitle.every_4_weeks];
  return (
    <LoadingScreen kind="back" title={p.budgetDates} backHref="/settings">
      <div className="flex flex-col gap-2">
        <span className="px-1 text-label font-semibold text-muted">{p.eachBudgetStarts}</span>
        {titles.map((title) => (
          <div key={title} className="flex min-h-row items-start gap-3 rounded-field border border-border-control bg-card px-3.5 py-3">
            <RadioMark checked={false} />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-row font-semibold">{title}</span>
              <span className="flex items-center text-caption leading-snug">
                {"\u00a0"}
                <Skeleton shape="line" width="w-48" height="h-3" />
              </span>
            </span>
          </div>
        ))}
        <RowLoading icon="calendar" label={p.dayOfMonth} />
      </div>
      <div className="fixed inset-x-4 bottom-7 z-30 mx-auto max-w-phone">
        <Button size="bottom" variant="primary" disabled>
          {m.common.save}
        </Button>
      </div>
    </LoadingScreen>
  );
}

/** C16 Import: its first step, before a file is chosen, which needs nothing loaded. */
export function ImportLoading() {
  const { m } = useI18n();
  return (
    <>
      <ScreenHeader kind="back" title={m.importer.screenTitle} />
      <div className="flex flex-1 flex-col gap-4 pt-3">
        <SkeletonForm>
          <ImportWizard categories={[]} today="" />
        </SkeletonForm>
      </div>
    </>
  );
}
