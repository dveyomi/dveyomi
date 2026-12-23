import { useId, type ReactNode } from "react";
import { bannerSurface } from "./BannerCard";
import { Button } from "./Button";

type Answer = { label: string; onClick: () => void };

type Props = {
  /** An `IconCircle` (40). */
  icon: ReactNode;
  /** The question, in 600: "Is Netflix a monthly payment?" */
  question: string;
  /** The rest of the sentence after it: "You paid £10.99 on 20 Sep, 20 Oct and 20 Nov." */
  detail: string;
  yes: Answer;
  no: Answer;
  /** While an answer is being saved, both buttons wait. */
  busy?: boolean;
};

/**
 * The banner card's yes/no form (DS3 banner card, E6): white, a brand-soft 1.5 border, a 40 icon, the
 * question in 600 running into its detail (14), then two 48 buttons sharing the row, primary and tonal
 * (R38). The answer just answers: the caller removes the card and shows a toast.
 */
export function AskCard({ icon, question, detail, yes, no, busy = false }: Props) {
  const id = useId();
  return (
    <section data-banner aria-labelledby={id} className={`flex flex-col gap-3 p-4 ${bannerSurface}`}>
      <div className="flex gap-3">
        {icon}
        <p className="min-w-0 text-label">
          <b id={id} className="font-semibold">
            {question}
          </b>{" "}
          {detail}
        </p>
      </div>
      <div className="flex gap-2">
        <Button size="card" variant="primary" className="flex-1" disabled={busy} onClick={yes.onClick}>
          {yes.label}
        </Button>
        <Button size="card" variant="tonal" className="flex-1" disabled={busy} onClick={no.onClick}>
          {no.label}
        </Button>
      </div>
    </section>
  );
}
