import { fireEvent, render, screen } from "@testing-library/react";
import { Activity, useState } from "react";
import { describe, expect, it } from "vitest";
import { FreshAfterSave, useMarkSaved } from "./FreshAfterSave";

function Form() {
  const [name, setName] = useState("");
  const markSaved = useMarkSaved();
  return (
    <>
      <input aria-label="field" value={name} onChange={(e) => setName(e.target.value)} />
      <button onClick={markSaved}>done</button>
    </>
  );
}
const screenKept = (mode: "visible" | "hidden") => (
  <Activity mode={mode}>
    <FreshAfterSave>
      <Form />
    </FreshAfterSave>
  </Activity>
);

/** Types, saves or not, leaves and comes back, as Next keeps the screen. */
function leaveAndReturn(save: boolean) {
  const { rerender } = render(screenKept("visible"));
  fireEvent.change(screen.getByLabelText("field"), { target: { value: "Hand cream" } });
  if (save) fireEvent.click(screen.getByText("done"));
  rerender(screenKept("hidden"));
  rerender(screenKept("visible"));
  return screen.getByLabelText("field");
}

describe("FreshAfterSave: a screen kept by Activity (cacheComponents)", () => {
  it("opens empty after a save", () => expect(leaveAndReturn(true)).toHaveValue(""));
  it("keeps what was typed when nothing was saved", () => expect(leaveAndReturn(false)).toHaveValue("Hand cream"));
});
