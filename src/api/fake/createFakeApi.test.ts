import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../errors";
import { createFakeApi } from "./createFakeApi";

describe("createFakeApi", () => {
  it("fails the next call when asked, then recovers", async () => {
    const api = createFakeApi();
    api.control.failNext("listBookings");
    await expect(api.listBookings("renter")).rejects.toMatchObject({ status: "NETWORK" });
    await expect(api.listBookings("renter")).resolves.toHaveLength(2);
  });

  it("answers after the configured latency", async () => {
    vi.useFakeTimers();
    const api = createFakeApi({ latencyMs: 300 });
    const onResolved = vi.fn();
    void api.getProfile().then(onResolved);
    await vi.advanceTimersByTimeAsync(299);
    expect(onResolved).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onResolved).toHaveBeenCalledWith(expect.objectContaining({ displayName: "Maya Chen" }));
  });

  it("denies bookings the user is not part of", async () => {
    const api = createFakeApi();
    await expect(api.getBooking("b9")).rejects.toEqual(new ApiError("FORBIDDEN", "Not a participant", "NOT_A_PARTICIPANT"));
  });

  it("returns copies, so callers cannot change the store by accident", async () => {
    const api = createFakeApi();
    const [first] = await api.listMyListings();
    first.title = "changed";
    expect(api.control.db.listings.find((item) => item.id === first.id)?.title).not.toBe("changed");
  });

  it("records calls", async () => {
    const api = createFakeApi();
    await api.searchListings({ q: "tent" });
    expect(api.control.calls("searchListings")).toEqual([{ method: "searchListings", args: [{ q: "tent" }] }]);
  });
});
