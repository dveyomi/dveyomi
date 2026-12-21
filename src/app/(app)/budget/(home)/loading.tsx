import { BudgetLoading } from "@/components/BudgetLoading";

/** SL2: Budget while its data loads. The title, tabs, card titles, nav and + are real from the first frame. */
export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-phone px-4 pt-5 pb-10">
      <BudgetLoading />
    </div>
  );
}
