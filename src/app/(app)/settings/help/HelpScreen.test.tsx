import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendFeedbackAction } = vi.hoisted(() => ({ sendFeedbackAction: vi.fn() }));
vi.mock("../feedback/actions", () => ({ sendFeedbackAction }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));

import { HelpScreen } from "./HelpScreen";

beforeEach(() => sendFeedbackAction.mockReset().mockResolvedValue({ ok: true }));

describe("Help and feedback (I5)", () => {
  it("a Help card of five topics, each opening its answer, and Send feedback", () => {
    render(<HelpScreen />);
    expect(screen.getByRole("heading", { name: "Help and feedback", level: 1 })).toBeInTheDocument();
    const help = screen.getByRole("region", { name: "Help" });
    expect(within(help).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "How a budget works",
      "Safe to spend each day",
      "Adding by voice",
      "Trips and cash abroad",
      "Recurring payments",
    ]);
    fireEvent.click(within(help).getByRole("button", { name: /Safe to spend each day/ }));
    expect(within(screen.getByRole("dialog", { name: "Safe to spend each day" })).getByText(/shared over the days until payday/)).toBeInTheDocument();
  });

  it("sends what was typed and says thanks; Send is off until there's enough to send", async () => {
    render(<HelpScreen />);
    const box = screen.getByRole("textbox", { name: "Send feedback" });
    expect(box).toHaveAttribute("placeholder", "What's working, or what isn't?");
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.change(box, { target: { value: "The calendar is lovely." } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    expect(sendFeedbackAction).toHaveBeenCalledWith({ kind: "idea", message: "The calendar is lovely.", includeDevice: false });
    expect(await screen.findByText("Thanks · we read every message")).toBeInTheDocument();
    expect(box).toHaveValue("");
  });

  it("shows why it wasn't sent and keeps the words", async () => {
    sendFeedbackAction.mockResolvedValue({ error: "We couldn't send that. Check your connection and try again." });
    render(<HelpScreen />);
    fireEvent.change(screen.getByRole("textbox", { name: "Send feedback" }), { target: { value: "Something broke here" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't send that.");
    expect(screen.getByRole("textbox", { name: "Send feedback" })).toHaveValue("Something broke here");
  });
});
