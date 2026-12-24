import { beforeEach, describe, expect, it, vi } from "vitest";

const data = vi.hoisted(() => ({ addPaidBefore: vi.fn(async () => 2), undoPaidBefore: vi.fn(async () => 2) }));
vi.mock("@/lib/data/trips", async (orig) => ({ ...(await orig<object>()), ...data }));
vi.mock("@/lib/supabase/server", () => ({ getUserId: vi.fn(async () => "u1"), createClient: vi.fn(async () => ({})) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { addPaidBeforeAction, undoPaidBeforeAction } from "./actions";

const TRIP = "11111111-1111-4111-8111-111111111111";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

beforeEach(() => Object.values(data).forEach((f) => f.mockClear()));

describe("Paid before the trip actions (R139)", () => {
  it("adds the ticked expenses and says how many went on", async () => {
    expect(await addPaidBeforeAction(TRIP, [A, B])).toEqual({ added: 2 });
    expect(data.addPaidBefore).toHaveBeenCalledWith({}, TRIP, [A, B]);
  });
  it("refuses a trip or a list it doesn't recognise, and nothing ticked, without touching anything", async () => {
    expect((await addPaidBeforeAction("nope", [A])).error).toBeTruthy();
    expect((await addPaidBeforeAction(TRIP, "x")).error).toBeTruthy();
    expect((await addPaidBeforeAction(TRIP, [])).error).toBeTruthy();
    expect((await addPaidBeforeAction(TRIP, [A, "x"])).error).toBeTruthy();
    expect(data.addPaidBefore).not.toHaveBeenCalled();
  });
  it("Undo takes them off the trip again", async () => {
    expect(await undoPaidBeforeAction(TRIP, [A, B])).toEqual({});
    expect(data.undoPaidBefore).toHaveBeenCalledWith({}, TRIP, [A, B]);
  });
});
