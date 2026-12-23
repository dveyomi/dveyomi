import { getServerI18n } from "@/i18n/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, ScreenHeader, Skeleton, SkeletonGroup } from "@/components/ds";
import { todayIn } from "@/lib/calc";
import { listFeedback } from "@/lib/data/feedback";
import { createClient, getUserId } from "@/lib/supabase/server";
import { getTimeZone } from "@/lib/today";
import { checkFromPath } from "@/lib/validation/feedback";
import { FeedbackForm } from "./FeedbackForm";
import { FeedbackList } from "./FeedbackList";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.feedback.title) };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** No board draws this page (unlinked; I5 sends feedback from Help): ds pieces, Task 14. The form (preset from ?kind= and ?from=) beside, or on a phone above, what you've sent. */
async function FeedbackContent({ searchParams }: { searchParams: SearchParams }) {
  if (!(await getUserId())) redirect("/login");
  const params = await searchParams;
  const kind = params.kind === "idea" ? "idea" : "bug";
  const from = checkFromPath(params.from);
  const [supabase, zone] = await Promise.all([createClient(), getTimeZone()]);
  const { m } = await getServerI18n();
  const sent = (await listFeedback(supabase)).map((f) => ({
    id: f.id,
    kind: f.kind,
    firstLine: f.firstLine,
    status: f.status,
    sentOn: todayIn(zone, new Date(f.createdAt)),
  }));

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-6">
      <div className="lg:col-span-2">
        <Card label={m.prefs.feedbackTitle}>
          <FeedbackForm initialKind={kind} from={from} />
        </Card>
      </div>
      <div className="flex flex-col gap-4">
        <Card labelledBy="feedback-sent" layout="flex flex-col gap-3">
          <h2 id="feedback-sent" className="text-label font-semibold text-muted">
            {m.feedback.sent}
          </h2>
          <FeedbackList items={sent} />
        </Card>
        <Card labelledBy="feedback-good" layout="flex flex-col gap-2">
          <h2 id="feedback-good" className="text-label font-semibold text-muted">
            {m.feedback.goodToKnow}
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-label">
            <li>{m.feedback.readEvery}</li>
            <li>{m.feedback.statusMeaning}</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const { m } = await getServerI18n();
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col gap-4 px-4 py-4 md:mx-0 md:max-w-none md:p-8">
      <ScreenHeader kind="back" backHref="/settings" title={m.feedback.title} />
      <Suspense
        fallback={
          <SkeletonGroup>
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-6">
              <div className="lg:col-span-2">
                <Skeleton shape="block" height="h-36" radius="lg" />
              </div>
              <Skeleton shape="block" height="h-36" radius="lg" />
            </div>
          </SkeletonGroup>
        }
      >
        <FeedbackContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
