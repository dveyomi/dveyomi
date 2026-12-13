import type { ReactNode } from "react";
import { ScreenHeader } from "./ScreenHeader";

type FormPageProps = {
  title: string;
  closeLabel: string;
  closeHref: string;
  children: ReactNode;
};

/**
 * The frame of a full-screen form (New category, New trip, Take out cash):
 * the round ✕ on the left, the title centred, then the form filling the
 * screen so its buttons sit at the bottom.
 */
export function FormPage({ title, closeLabel, closeHref, children }: FormPageProps) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-phone flex-col gap-4 px-4 py-4 md:min-h-0 md:max-w-xl md:p-8">
      <ScreenHeader title={title} closeHref={closeHref} closeLabel={closeLabel} />
      {children}
    </div>
  );
}
