/**
 * An invisible 44×44 tap target centred on a smaller control (a 22 radio, a 28 chip, a 40 pill).
 * The control must not clip its overflow. Tap targets are at least 44×44 (R92).
 */
export const hitArea =
  "relative after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-icon-button after:min-w-icon-button after:-translate-x-1/2 after:-translate-y-1/2";
