import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DateRangeRow, FormActions, FormPage } from ".";

describe("FormActions", () => {
  it("puts a large, full-width Save at the bottom, submitting the form", () => {
    const submit = vi.fn((e: Event) => e.preventDefault());
    render(
      <form onSubmit={(e) => submit(e.nativeEvent)}>
        <FormActions primary={{ label: "Save" }} />
      </form>,
    );
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toHaveAttribute("type", "submit");
    expect(save.className).toContain("w-full");
    expect(save.className).toContain("h-13");
    fireEvent.click(save);
    expect(submit).toHaveBeenCalledOnce();
  });

  it("offers a second button beside Save and a red Delete on the edit version", () => {
    const onDelete = vi.fn();
    render(<FormActions primary={{ label: "Save", busy: true, busyLabel: "Saving…" }} secondary={{ label: "Cancel", href: "/expenses/cash" }} remove={{ label: "Delete", onClick: onDelete }} />);
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/expenses/cash");
    const del = screen.getByRole("button", { name: "Delete" });
    expect(del.className).toContain("bg-danger");
    fireEvent.click(del);
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("can keep the second button to wide screens only (Cancel on a phone is the ✕)", () => {
    render(<FormActions primary={{ label: "Save" }} secondary={{ label: "Cancel", onClick: () => {}, wideOnly: true }} />);
    expect(screen.getByRole("button", { name: "Cancel" }).parentElement?.className).toContain("hidden md:block");
  });
});

describe("FormPage", () => {
  it("has the ✕ on the left, the title centred, and the form below", () => {
    render(
      <FormPage title="Take out cash" closeHref="/expenses/cash" closeLabel="Close">
        <p>fields</p>
      </FormPage>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Take out cash" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Close" })).toHaveAttribute("href", "/expenses/cash");
    expect(screen.getByText("fields")).toBeInTheDocument();
  });
});

describe("DateRangeRow", () => {
  const labels = { starts: "Starts", ends: "Ends" };
  it("shows both dates in one card, with the length, and the phone's date picker on each", () => {
    const onChange = vi.fn();
    render(
      <DateRangeRow
        labels={labels}
        start="2027-04-04"
        end="2027-04-18"
        shownStart="Sun 4 Apr"
        shownEnd="Sun 18 Apr"
        summary="15 days"
        onChange={onChange}
      />,
    );
    const starts = screen.getByLabelText("Starts");
    const ends = screen.getByLabelText("Ends");
    expect(starts).toHaveAttribute("type", "date");
    expect(ends).toHaveAttribute("min", "2027-04-04");
    expect(screen.getByText("Sun 4 Apr")).toBeInTheDocument();
    expect(screen.getByText("15 days")).toBeInTheDocument();
    fireEvent.change(ends, { target: { value: "2027-04-20" } });
    expect(onChange).toHaveBeenCalledWith({ start: "2027-04-04", end: "2027-04-20" });
  });

  it("marks the date that is wrong and says why", () => {
    render(
      <DateRangeRow labels={labels} start="2027-04-04" end="2027-04-01" shownStart="4 Apr" shownEnd="1 Apr" onChange={() => {}} error={{ field: "end", message: "Ends must be after Starts." }} />,
    );
    expect(screen.getByLabelText("Ends")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Starts")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByRole("alert")).toHaveTextContent("Ends must be after Starts.");
  });
});
