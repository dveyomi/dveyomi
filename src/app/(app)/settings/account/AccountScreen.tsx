"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, FormError, IconCircle, ListCard, ScreenHeader, TextInput, Toast } from "@/components/ds";
import { Icon } from "@/components/ds";
import { useI18n } from "@/i18n/client";
import { DELETE_CONFIRMATION } from "@/lib/validation/settings";

/** Success is only the route's own redirect to /login?deleted=1, never some other page (such as sign-in). */
function isDeletedLanding(url: string): boolean {
  const landing = new URL(url, window.location.href);
  return landing.pathname === "/login" && landing.searchParams.get("deleted") === "1";
}

/** Saves a downloaded file under its name (the browser puts it in Downloads). */
function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * I3 · Account: the email, Download my data (then I3d's toast, no Undo, 4 s) and Delete account, which
 * turns on once DELETE is typed and posts to /api/account/delete; on success the route has signed the
 * user out and redirects to /login?deleted=1.
 */
export function AccountScreen({ email }: { email: string | null }) {
  const { m } = useI18n();
  const p = m.prefs;
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function download() {
    if (downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch("/api/export");
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setDownloadError(data?.error ?? m.settings.exportFailed);
      } else {
        save(await res.blob(), "pocket-data.zip");
        setDownloaded((n) => n + 1);
      }
    } catch {
      setDownloadError(m.settings.exportFailed);
    }
    setDownloading(false);
  }

  async function remove(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (typed !== DELETE_CONFIRMATION || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const body = new FormData();
      body.set("confirm", typed);
      const res = await fetch("/api/account/delete", { method: "POST", body });
      if (res.ok && res.redirected && isDeletedLanding(res.url)) {
        window.location.assign(res.url);
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setDeleteError(data?.error ?? m.settingsPage.deleteFailed);
    } catch {
      setDeleteError(m.settingsPage.deleteFailed);
    }
    setDeleting(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader kind="back" title={p.account} backHref="/settings" />
      {email ? (
        <ListCard startsWith="row">
          <div className="flex min-h-picker items-center gap-3 text-row">
            <span className="text-muted">
              <Icon name="mail" size="md" />
            </span>
            <span className="flex-1">{p.email}</span>
            <span className="min-w-0 truncate text-muted">{email}</span>
          </div>
        </ListCard>
      ) : null}
      <Card>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <IconCircle icon="download" tone="brand" />
            <span className="min-w-0 flex-1">
              <span className="block text-row font-medium">{p.download}</span>
              <span className="block text-caption text-muted">{p.downloadDetail}</span>
            </span>
          </div>
          <Button size="bottom" variant="tonal" className="font-semibold" onClick={download} disabled={downloading} aria-busy={downloading}>
            {downloading ? p.downloading : p.downloadButton}
          </Button>
          <FormError>{downloadError}</FormError>
        </div>
      </Card>
      <Card>
        <form onSubmit={remove} className="flex flex-col gap-3">
          <h2 className="text-heading font-semibold text-danger-fg">{p.deleteTitle}</h2>
          <p className="-mt-1 text-label text-muted">{p.deleteBody}</p>
          <TextInput
            label={p.typeDelete}
            name="confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={DELETE_CONFIRMATION}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
          />
          <Button type="submit" size="bottom" variant="dangerTint" disabled={typed !== DELETE_CONFIRMATION || deleting} aria-busy={deleting}>
            {deleting ? p.deleting : p.deleteButton}
          </Button>
          {typed !== DELETE_CONFIRMATION ? <p className="text-center text-caption text-muted">{p.deleteHint}</p> : null}
          <FormError>{deleteError}</FormError>
        </form>
      </Card>
      {downloaded > 0 ? <Toast key={downloaded} message={p.downloaded} subline={p.downloadedWhere} /> : null}
    </div>
  );
}
