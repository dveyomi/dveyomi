"use client";

import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { undoImportAction } from "@/app/(app)/settings/import/actions";
import { BottomSheet, Button, FieldError, IconCircle, ListCard, ListRow } from "@/components/ds";
import { type IsoDate } from "@/lib/calc";

/** A past import as the list shows it: `importedOn` is the day it was imported, in the user's zone. */
export type RecentImport = { id: string; filename: string; importedOn: IsoDate; rowCount: number };

/**
 * The latest imports under C16's file card, each with Undo: after a confirmation it removes that
 * import's expenses (including any edited since) and the import. The sheet acts only on its button.
 */
export function RecentImports({ imports }: { imports: RecentImport[] }) {
  const { m, fmt } = useI18n();
  const w = m.importer;
  const router = useRouter();
  const headingId = useId();
  const [confirming, setConfirming] = useState<RecentImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function undo() {
    if (!confirming) return;
    const batch = confirming;
    setConfirming(null);
    setError(null);
    setBusy(true);
    try {
      const result = await undoImportAction(batch.id);
      if ("error" in result) setError(result.error);
      else router.refresh();
    } catch {
      setError(w.undoFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ListCard labelledBy={headingId}>
      <div className="flex min-h-12 items-center">
        <h2 id={headingId} className="text-heading font-semibold">
          {w.recent}
        </h2>
      </div>
      {imports.length === 0 ? (
        <p className="pb-3 text-label text-muted">{w.noImports}</p>
      ) : (
        imports.map((b) => (
          <ListRow
            key={b.id}
            icon={<IconCircle icon="file" tone="brand" />}
            title={b.filename}
            detail={w.importLine(fmt.dayMonthYear(b.importedOn), w.count(b.rowCount, "expense"))}
            trailing={
              <Button size="card" variant="text" aria-label={w.undoOf(b.filename)} disabled={busy} onClick={() => setConfirming(b)}>
                {w.undo}
              </Button>
            }
          />
        ))
      )}
      {error ? (
        <div className="pb-3">
          <FieldError announce>{error}</FieldError>
        </div>
      ) : null}
      <BottomSheet
        title={w.undoTitle}
        description={confirming ? w.undoBody(w.count(confirming.rowCount, "expense"), confirming.filename) : undefined}
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        dismiss="none"
        role="alertdialog"
      >
        <Button size="bottom" variant="danger" className="w-full" onClick={undo}>
          {w.undoImport}
        </Button>
        <Button size="bottom" variant="tonal" onClick={() => setConfirming(null)}>
          {m.common.cancel}
        </Button>
      </BottomSheet>
    </ListCard>
  );
}
