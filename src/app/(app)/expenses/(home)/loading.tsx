import { ExpensesLoading } from "@/components/ExpensesLoading";

/** SL1: Expenses while its data loads. The title, Trips, tabs, Recent, nav and + are real from the first frame. */
export default function Loading() {
  return (
    <div className="mx-auto flex w-full max-w-phone flex-col px-4 pt-5 pb-10 md:mx-0 md:max-w-none md:p-8">
      <ExpensesLoading />
    </div>
  );
}
