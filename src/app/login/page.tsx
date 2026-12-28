import type { Metadata } from "next";
import { Suspense } from "react";
import { AppLogo } from "@/components/ds";
import { getServerI18n } from "@/i18n/server";
import { DeletedNotice } from "./DeletedNotice";
import { GoogleSignIn, GoogleSignInFallback } from "./GoogleSignIn";
import { LanguageButton } from "./LanguageButton";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getServerI18n();
  return { title: m.shell.pageTitle(m.auth.signIn) };
}

/** A1 · Sign in: the language at the top right (R114), Pocket in the middle, Google only at the bottom. */
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { m } = await getServerI18n();
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-phone flex-1 flex-col px-4 pt-5 pb-7">
      <div className="absolute top-4 right-4">
        <LanguageButton />
      </div>
      <div className="flex flex-col items-center gap-3 px-2 pt-35 text-center">
        <AppLogo />
        <h1 translate="no" className="mt-2 text-app-name font-semibold tracking-app-name">
          {m.setup.appName}
        </h1>
        <p className="max-w-72.5 text-body leading-step text-muted">{m.setup.tagline}</p>
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <Suspense fallback={null}>
          <DeletedNotice searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<GoogleSignInFallback />}>
          <GoogleSignIn />
        </Suspense>
      </div>
    </main>
  );
}
