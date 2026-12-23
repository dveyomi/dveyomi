import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), back: vi.fn() }) }));

import { SETUP_DRAFT_KEY } from "@/lib/setupDraft";
import { AccountScreen } from "./AccountScreen";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

describe("Account (I3)", () => {
  it("shows the email, Download my data, and Delete account off until DELETE is typed", () => {
    render(<AccountScreen email="you@example.com" />);
    expect(screen.getByRole("heading", { name: "Account", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("you@example.com")).toBeInTheDocument();
    expect(screen.getByText("A file of every budget, expense, fund and trip")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Delete account" })).toHaveClass("text-danger-fg");
    const del = screen.getByRole("button", { name: "Delete account" });
    expect(del).toBeDisabled();
    expect(screen.getByText("Turns on once you've typed DELETE")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "delete" } });
    expect(del).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    expect(del).toBeEnabled();
  });

  it("Download fetches the file, saves it, then says where it went (I3d): a toast with no Undo", async () => {
    fetchMock.mockResolvedValue(new Response("zip", { status: 200 }));
    render(<AccountScreen email="you@example.com" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Download" })));
    expect(fetchMock).toHaveBeenCalledWith("/api/export");
    const toast = (await screen.findByText("Downloaded · pocket-data.zip")).closest('[role="status"]');
    expect(toast).toHaveTextContent("In your Downloads folder");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it("keeps the file's address until the browser has started saving it (Safari cancels one revoked at once)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fetchMock.mockResolvedValue(new Response("zip", { status: 200 }));
      render(<AccountScreen email="you@example.com" />);
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Download" })));
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      await act(async () => vi.advanceTimersByTime(60_000));
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:x");
    } finally {
      vi.useRealTimers();
    }
  });

  it("a failed download says so, with no toast", async () => {
    fetchMock.mockResolvedValue(Response.json({ error: "We couldn't export your data. Try again in a moment." }, { status: 500 }));
    render(<AccountScreen email="you@example.com" />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Download" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't export your data.");
    expect(screen.queryByText("Downloaded · pocket-data.zip")).toBeNull();
  });

  it("Delete account posts DELETE and follows the route to the signed-out page", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign, href: "http://localhost/settings/account" });
    fetchMock.mockResolvedValue({ ok: true, redirected: true, url: "http://localhost/login?deleted=1" });
    render(<AccountScreen email="you@example.com" />);
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Delete account" })));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/account/delete");
    expect(assign).toHaveBeenCalledWith("http://localhost/login?deleted=1");
  });

  it("Delete account forgets an unfinished setup left on this browser", async () => {
    vi.stubGlobal("location", { ...window.location, assign: vi.fn(), href: "http://localhost/settings/account" });
    localStorage.setItem(SETUP_DRAFT_KEY, "{}");
    fetchMock.mockResolvedValue({ ok: true, redirected: true, url: "http://localhost/login?deleted=1" });
    render(<AccountScreen email="you@example.com" />);
    fireEvent.change(screen.getByLabelText("Type DELETE to confirm"), { target: { value: "DELETE" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Delete account" })));
    expect(localStorage.getItem(SETUP_DRAFT_KEY)).toBeNull();
  });
});
