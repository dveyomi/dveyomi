"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteCategoryAction, removeFromBudgetAction } from "@/app/(app)/budget/actions";
import { BottomSheet, Button, ButtonLink, ConfirmDialog, IconButton } from "@/components/ui";
import type { CategoryUse } from "@/lib/data/budgetEdit";

type CategoryMenuProps = {
  categoryId: string;
  name: string;
  /**
   * Why it can't be deleted, or null when it can. A category in use can only be removed from the budget.
   * Left out on the budget list, where it isn't known: Delete then opens the category's screen to ask there.
   */
  inUse?: CategoryUse | null;
  /** Whether it has an allocation this period (so "Remove from budget" means something). */
  inBudget?: boolean;
  /** Open straight on the delete question (the list's Delete lands here with ?delete=1). */
  startDelete?: boolean;
  /** The ⋯ button's accessible name; defaults to "More actions". */
  label?: string;
};


type Open = "menu" | "delete" | null;

/** The ⋯ menu on a category (its screen, or its row on the budget list): Edit, and Delete (or remove from budget). */
export function CategoryMenu({ categoryId, name, inUse, inBudget = false, startDelete = false, label }: CategoryMenuProps) {
  const { m } = useI18n();
  const c = m.category;
  const reasons: Record<CategoryUse, string> = c.reasons;
  const router = useRouter();
  const [open, setOpen] = useState<Open>(startDelete && inUse !== undefined ? "delete" : null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startPending] = useTransition();
  const close = () => {
    setError(null);
    setOpen(null);
  };

  function run(action: () => Promise<{ error: string } | undefined>) {
    startPending(async () => {
      const result = await action();
      if (result?.error) return setError(result.error);
      close();
      router.refresh();
    });
  }

  return (
    <>
      <IconButton icon="more" label={label ?? c.moreActions} onClick={() => setOpen("menu")} />
      <BottomSheet open={open === "menu"} onClose={close} title={name}>
        <div className="flex flex-col gap-3">
          <ButtonLink href={`/budget/${categoryId}/edit`} variant="secondary" icon="edit" fullWidth>
            {c.edit}
          </ButtonLink>
          {inUse === undefined ? (
            <ButtonLink href={`/budget/${categoryId}?delete=1`} variant="secondary" icon="trash" fullWidth>
              {c.deleteCategory}
            </ButtonLink>
          ) : (
            <Button variant="secondary" fullWidth onClick={() => setOpen("delete")}>
              {c.deleteCategory}
            </Button>
          )}
        </div>
      </BottomSheet>

      {inUse === undefined ? null : inUse === null ? (
        <ConfirmDialog
          open={open === "delete"}
          title={c.deleteTitle(name)}
          body={error ?? c.deleteBody}
          confirmLabel={pending ? c.deleting : m.common.delete}
          tone="danger"
          onConfirm={() => run(() => deleteCategoryAction(categoryId))}
          onCancel={close}
        />
      ) : inBudget ? (
        <ConfirmDialog
          open={open === "delete"}
          title={c.inUseTitle(name)}
          body={
            error ??
            c.inUseRemove(reasons[inUse])
          }
          confirmLabel={pending ? c.removing : c.removeFromBudget}
          onConfirm={() => run(() => removeFromBudgetAction(categoryId))}
          onCancel={close}
        />
      ) : (
        <BottomSheet open={open === "delete"} onClose={close} title={c.inUseTitle(name)} role="alertdialog">
          <p className="text-body text-muted">
            {c.inUseNothing(reasons[inUse])}
          </p>
          <div className="mt-6 flex md:justify-end">
            <Button variant="secondary" fullWidth onClick={close} className="md:w-auto">
              {c.ok}
            </Button>
          </div>
        </BottomSheet>
      )}
    </>
  );
}

