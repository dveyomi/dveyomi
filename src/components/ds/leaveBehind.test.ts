import { afterEach, describe, expect, it, vi } from "vitest";
import { leaveBehind } from "./leaveBehind";
import { stubLeaving } from "./testing";

/** What a closing sheet or menu looks like in the page when it goes. */
function panel() {
  const box = document.createElement("div");
  box.className = "p-1.5 animate-menu-in";
  box.id = "menu-1";
  box.setAttribute("role", "menu");
  box.innerHTML = '<label for="x">Edit</label><input id="x" name="pick" type="radio" checked><span class="animate-spin">…</span>';
  document.body.append(box);
  return box;
}

describe("leaveBehind", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("leaves a copy that animates out, and removes it when the animation ends", async () => {
    const end = stubLeaving();
    const box = panel();
    const copy = leaveBehind(box, document.body, { "animate-menu-in": "animate-menu-out" });
    box.remove();
    expect(copy).toHaveClass("p-1.5", "animate-menu-out");
    expect(copy).not.toHaveClass("animate-menu-in");
    expect(document.body).toContainElement(copy);
    await end();
    expect(document.body).not.toContainElement(copy);
  });

  it("the copy can't be tapped, focused, read out or mistaken for the real one", () => {
    stubLeaving();
    const box = panel();
    const copy = leaveBehind(box, document.body, { "animate-menu-in": "animate-menu-out" })!;
    expect(copy).toHaveAttribute("aria-hidden", "true");
    expect(copy).toHaveAttribute("inert");
    expect(copy).toHaveClass("pointer-events-none");
    expect(copy).not.toHaveAttribute("id");
    expect(copy).not.toHaveAttribute("role");
    expect(copy.querySelector("[id], [name], [for], [role]")).toBeNull();
    // A copied radio with the same name would untick the real one.
    expect(box.querySelector("input")!.checked).toBe(true);
  });

  it("nothing inside the copy starts its own animation again", () => {
    stubLeaving();
    const copy = leaveBehind(panel(), document.body, { "animate-menu-in": "animate-menu-out" })!;
    expect(copy.querySelector<HTMLElement>(".animate-spin")!.style.animationName).toBe("none");
  });

  it("with nothing to animate (reduced motion) it leaves no copy at all", () => {
    const box = panel();
    expect(leaveBehind(box, document.body, { "animate-menu-in": "animate-menu-out" })).toBeNull();
    box.remove();
    expect(document.body.children).toHaveLength(0);
  });
});
