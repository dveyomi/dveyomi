import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SETUP_DRAFT_KEY } from "@/lib/setupDraft";
import { formFacts, keepFormFacts, type FormFacts } from "@/lib/formFacts";
import { SignOutButton } from "./SignOutButton";

describe("Sign out (I1)", () => {
  it("forgets an unfinished setup, so the next person on this browser doesn't see it", () => {
    localStorage.setItem(SETUP_DRAFT_KEY, "{}");
    keepFormFacts({} as FormFacts);
    render(
      <form onSubmit={(e) => e.preventDefault()}>
        <SignOutButton />
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
    expect(formFacts()).toBeNull();
  });
});
