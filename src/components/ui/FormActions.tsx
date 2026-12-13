import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";

type Action = {
  label: string;
  /** A link instead of a button (e.g. Cancel back to a list). */
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
};

type FormActionsProps = {
  /** Save: always submits the form. `busy` disables it and shows `busyLabel`. */
  primary: Omit<Action, "href" | "onClick"> & { busy?: boolean; busyLabel?: string; onClick?: () => void };
  /** A second button beside Save (Add another, Cancel). `submit` makes it submit too. */
  secondary?: Action & { wideOnly?: boolean; submit?: boolean };
  /** Delete on the edit version, in red. */
  remove?: Action & { busy?: boolean; busyLabel?: string };
};

/**
 * The bottom of every form, as on Add expense: a large, full-width Save, an
 * optional second button beside it, and Delete in red on the edit version. On
 * wide screens the buttons sit on the right under a line, Delete on the left.
 */
export function FormActions({ primary, secondary, remove }: FormActionsProps) {
  const second = secondary ? (
    secondary.wideOnly ? (
      <div className="hidden md:block">
        {secondary.href ? (
          <ButtonLink href={secondary.href} variant="secondary">
            {secondary.label}
          </ButtonLink>
        ) : (
          <Button variant="secondary" onClick={secondary.onClick} disabled={secondary.disabled}>
            {secondary.label}
          </Button>
        )}
      </div>
    ) : (
      <div className="flex-1 md:flex-none">
        {secondary.href ? (
          <ButtonLink href={secondary.href} variant="secondary" size="lg" fullWidth>
            {secondary.label}
          </ButtonLink>
        ) : (
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            type={secondary.submit ? "submit" : "button"}
            onClick={secondary.onClick}
            disabled={secondary.disabled}
            className="whitespace-nowrap"
          >
            {secondary.label}
          </Button>
        )}
      </div>
    )
  ) : null;

  return (
    <div className="mt-auto flex flex-col-reverse gap-3 pt-2 md:flex-row md:items-center md:border-t md:border-border md:pt-6">
      {remove ? (
        <div className="md:mr-auto">
          <Button variant="danger" fullWidth onClick={remove.onClick} disabled={remove.disabled || remove.busy}>
            {remove.busy && remove.busyLabel ? remove.busyLabel : remove.label}
          </Button>
        </div>
      ) : null}
      <div className="flex gap-3 md:ml-auto">
        {second}
        <div className="flex-2 md:flex-none">
          <Button variant="primary" size="lg" type="submit" fullWidth onClick={primary.onClick} disabled={primary.disabled || primary.busy}>
            {primary.busy && primary.busyLabel ? primary.busyLabel : primary.label}
          </Button>
        </div>
      </div>
    </div>
  );
}
