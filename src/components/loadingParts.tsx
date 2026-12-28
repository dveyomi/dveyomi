"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ComponentProps, type ReactNode } from "react";
import { Card, CardAmountRoom, ListCard, ScreenHeader, Skeleton, SkeletonForm } from "@/components/ds";

/** What the screens' loading states share (R111): the way back works, the rest is real words and shapes. */

type Draw = (path: string, query: URLSearchParams) => ReactNode;

/** Draws from the address, which only the browser knows: the page's ready-made part is drawn without one. */
export function FromAddress({ draw }: { draw: Draw }) {
  return (
    <Suspense fallback={draw("", new URLSearchParams())}>
      <Address draw={draw} />
    </Suspense>
  );
}

function Address({ draw }: { draw: Draw }) {
  return draw(usePathname(), useSearchParams());
}

/** The id after a part of the address: "f" after "funds" in /budget/funds/f/edit. */
export function idAfter(path: string, part: string): string {
  const parts = path.split("/");
  const at = parts.indexOf(part);
  return at < 0 ? "" : (parts[at + 1] ?? "");
}

/** A subtitle's room while its words aren't known. */
export const BLANK = "\u00a0";

/** A header that works over a screen that can't be used yet. */
export function LoadingScreen({ children, tight = false, room = "flex-1", ...header }: { children: ReactNode; /** 12 between its parts, where the screen has 12. */ tight?: boolean; /** Its height, for a screen that sets its own (its foot button sits by it). */ room?: string } & Pick<ComponentProps<typeof ScreenHeader>, "title" | "subtitle" | "backHref"> & { kind: "back" | "close" }) {
  return (
    <div className={`flex flex-col ${room} ${tight ? "gap-3" : "gap-4"}`}>
      <ScreenHeader {...header} />
      <SkeletonForm>{tight ? <div className="flex flex-1 flex-col gap-3">{children}</div> : children}</SkeletonForm>
    </div>
  );
}

/** Rows of 64: an icon, a name over a line, an amount. */
export function RowsLoading({ n, icon = true }: { n: number; icon?: boolean }) {
  return Array.from({ length: n }, (_, i) => (
    <div key={i} data-skeleton-row className="flex min-h-row items-center gap-3 border-b border-border last:border-b-0">
      {icon ? <Skeleton shape="circle" height="size-icon-circle" /> : null}
      <span className="flex flex-1 flex-col gap-1.5">
        <Skeleton shape="line" width="w-28" height="h-3.5" />
        <Skeleton shape="line" width="w-20" height="h-3" />
      </span>
      <Skeleton shape="line" width="w-14" height="h-3.5" />
    </div>
  ));
}

/** A card of rows. */
export function ListLoading({ n, icon }: { n: number; icon?: boolean }) {
  return (
    <ListCard startsWith="row">
      <RowsLoading n={n} icon={icon} />
    </ListCard>
  );
}

/** A summary card: its label when known, the amount, and one line under it. */
export function SummaryLoading({ label, line = true }: { label?: string; line?: boolean }) {
  return (
    <Card layout="flex flex-col gap-3">
      <span className="flex items-center text-caption text-muted">
        {label ?? (
          <>
            {BLANK}
            <Skeleton shape="line" width="w-24" height="h-3" />
          </>
        )}
      </span>
      <span className="-mt-1.5">
        <CardAmountRoom />
      </span>
      {line ? (
        <span className="flex items-center text-caption">
          {BLANK}
          <Skeleton shape="line" width="w-48" height="h-3" />
        </span>
      ) : null}
    </Card>
  );
}

/** An amount's box: the field's own size and border. */
export function FieldLoading({ width = "w-full" }: { width?: string }) {
  return (
    <span className={`flex h-input shrink-0 items-center rounded-field border border-border-field bg-card px-3.5 ${width}`}>
      <Skeleton shape="line" width="w-14" height="h-3.5" />
    </span>
  );
}
