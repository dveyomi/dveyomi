import { getServerI18n } from "@/i18n/server";
import type { ReactNode } from "react";
import { FormPage } from "@/components/ui";

/** The frame shared by Take out cash and a withdrawal's edit page. */
export async function WithdrawalPage({ title, children }: { title: string; children: ReactNode }) {
  const { m } = await getServerI18n();
  return (
    <FormPage title={title} closeHref="/expenses/cash" closeLabel={m.common.close}>
      {children}
    </FormPage>
  );
}
