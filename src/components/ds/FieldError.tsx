import type { ReactNode } from "react";

/**
 * What is wrong with one field, in words under it (13, danger ink, 4 above): never colour alone. The field
 * points at it with `aria-describedby`; a line no field points at (a group of pills) is `announce`d instead.
 */
export function FieldError({ id, announce = false, children }: { id?: string; announce?: boolean; children: ReactNode }) {
  if (children === null || children === undefined || children === false || children === "") return null;
  return (
    <p id={id} role={announce ? "alert" : undefined} className="pt-1 text-caption text-danger-fg">
      {children}
    </p>
  );
}

/** The one line above a form's buttons for a refusal that belongs to no field (14, danger ink, announced). */
export function FormError({ children }: { children: ReactNode }) {
  if (children === null || children === undefined || children === false || children === "") return null;
  return (
    <p role="alert" className="text-label text-danger-fg">
      {children}
    </p>
  );
}
