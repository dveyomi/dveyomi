import { Suspense, type ReactNode } from "react";
import { BottomNavBar } from "@/components/ds";
import { JustAddedFromLink } from "@/components/JustAddedFromLink";
import { PageMemory } from "@/components/PageMemory";
import { ScreenSlide } from "@/components/ScreenSlide";
import { SkipLink } from "./SkipLink";
import { FormFactsLoader } from "./FormFactsLoader";
import { ProfilePrefs } from "./ProfilePrefs";
import { RecurringCatchUp } from "./RecurringCatchUp";
import { SignedInSync } from "./SignedInSync";
import { TripNav } from "./TripNav";

/** Signed-in app shell: floating bottom nav on a phone, left rail from 768px. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      {/* The ds bottom nav, here in the persistent layout so it stays mounted across tab changes (the
          pill's slide and the icon's pop need it, R80). On a route with an unknown dynamic param
          (/budget/[categoryId]) the pathname is only known at request time, so the prerendered shell
          shows the nav with nothing current. */}
      <Suspense fallback={<BottomNavBar pathname={null} />}>
        <TripNav />
      </Suspense>
      {/* Slides screens across as you open them and go back. Before the screen itself: see ScreenSlide. */}
      <Suspense fallback={null}>
        <ScreenSlide />
      </Suspense>
      <main id="main" className="flex flex-1 flex-col pb-nav-clearance outline-none md:pb-0 md:pl-60">
        {children}
      </main>
      {/* Remembers the page for "the page you came from" in a bug report. */}
      <Suspense fallback={null}>
        <PageMemory />
      </Suspense>
      {/* The expense just added, named in the link back to its list: tints its row once. */}
      <Suspense fallback={null}>
        <JustAddedFromLink />
      </Suspense>
      {/* Reads the session, so it streams in rather than holding up the shell. */}
      <Suspense fallback={null}>
        <SignedInSync />
      </Suspense>
      {/* Keeps this device's language and currency cookies in step with the profile. */}
      <Suspense fallback={null}>
        <ProfilePrefs />
      </Suspense>
      {/* What the forms are laid out from, so their loading state matches them (R111). */}
      <Suspense fallback={null}>
        <FormFactsLoader />
      </Suspense>
      {/* Adds recurring payments due since the last run; never blocks rendering. */}
      <Suspense fallback={null}>
        <RecurringCatchUp />
      </Suspense>
    </>
  );
}
