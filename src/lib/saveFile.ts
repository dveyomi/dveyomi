/** Saves a downloaded file under its name (the browser puts it in Downloads). */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Revoked later, not at once: Safari cancels a download whose address goes before it has started.
  setTimeout(() => URL.revokeObjectURL(url), 40_000);
}
