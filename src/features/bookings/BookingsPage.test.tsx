import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError, createFakeApi } from "@/api";
import { renderApp } from "@/test-utils";
import { bookingsKeys } from "./hooks";

describe("BookingsPage", () => {
  it("lists the renter's bookings", async () => {
    renderApp({ route: "/bookings?as=renter" });
    const list = await screen.findByRole("list", { name: "Things you rent" });
    expect(within(list).getByRole("link", { name: "Lakeside 4-person tent" })).toBeInTheDocument();
    expect(within(list).getByRole("link", { name: "Mirrorless camera kit" })).toBeInTheDocument();
  });

  it("opens a booking in the drawer over the list", async () => {
    const { user, router } = renderApp({ route: "/bookings?as=renter" });
    await user.click(await screen.findByRole("link", { name: "Lakeside 4-person tent" }));
    const drawer = await screen.findByRole("dialog", { name: "Booking details" });
    expect(within(drawer).getByText("Omar Haddad")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/bookings/b1");

    await user.click(within(drawer).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Booking details" })).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Things you rent" })).toBeInTheDocument();
  });

  it("puts the person's side in the URL when a link has none", async () => {
    const { router } = renderApp({ route: "/bookings/b3" });
    expect(await screen.findByRole("dialog", { name: "Booking details" })).toBeInTheDocument();
    expect(router.state.location.search).toBe("?as=lender");
  });

  it("shows someone else's booking as not available", async () => {
    renderApp({ route: "/bookings/b9?as=renter" });
    expect(await screen.findByRole("heading", { name: "This page isn't available" })).toBeInTheDocument();
    expect(screen.queryByText("Stage keyboard 88 keys")).not.toBeInTheDocument();
  });

  describe("when the open booking is refreshed", () => {
    async function openTent() {
      const app = renderApp({ route: "/bookings/b1?as=renter" });
      const drawer = await screen.findByRole("dialog", { name: "Booking details" });
      expect(within(drawer).getByText("Omar Haddad")).toBeInTheDocument();
      return app;
    }

    async function refreshBooking(app: Awaited<ReturnType<typeof openTent>>) {
      const before = app.api.control.calls("getBooking").length;
      await app.queryClient.refetchQueries({ queryKey: bookingsKeys.detail("b1") });
      await waitFor(() => expect(app.api.control.calls("getBooking").length).toBe(before + 1));
    }

    it("keeps the list and the open booking when the refresh fails", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking");
      await refreshBooking(app);

      // Setup check, not user-facing: proves the refresh really failed, so the assertions below test the error path.
      expect(app.queryClient.getQueryState(bookingsKeys.detail("b1"))?.status).toBe("error");
      const drawer = screen.getByRole("dialog", { name: "Booking details" });
      expect(within(drawer).getByText("Omar Haddad")).toBeInTheDocument();
      expect(screen.getByRole("list", { name: "Things you rent" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Couldn't load bookings" })).not.toBeInTheDocument();
    });

    it("tells the person a refresh failed and lets them try again", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking");
      await refreshBooking(app);

      const drawer = screen.getByRole("dialog", { name: "Booking details" });
      expect(within(drawer).getByRole("status")).toHaveTextContent("Couldn't refresh this booking. Showing saved details.");

      const tent = app.api.control.db.bookings.find((item) => item.id === "b1");
      if (!tent) throw new Error("seed booking b1 missing");
      tent.status = "cancelled";
      await app.user.click(within(drawer).getByRole("button", { name: "Try again" }));

      expect(await within(drawer).findByText("Cancelled")).toBeInTheDocument();
      expect(within(drawer).getByRole("status")).toBeEmptyDOMElement();
      expect(within(drawer).queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    });

    it("keeps an empty status region in the drawer, so screen readers announce a later failure", async () => {
      await openTent();
      const drawer = screen.getByRole("dialog", { name: "Booking details" });
      expect(within(drawer).getByRole("status")).toBeEmptyDOMElement();
    });

    it("keeps the Try again button out of the status region", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking");
      await refreshBooking(app);

      const status = within(screen.getByRole("dialog", { name: "Booking details" })).getByRole("status");
      expect(status).toHaveTextContent("Couldn't refresh this booking. Showing saved details.");
      expect(within(status).queryByRole("button")).not.toBeInTheDocument();
    });

    it("shows the retry in progress, then the failure again if it fails", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking");
      await refreshBooking(app);

      const drawer = screen.getByRole("dialog", { name: "Booking details" });
      app.api.control.setLatency(300, "getBooking");
      app.api.control.failNext("getBooking");
      await app.user.click(within(drawer).getByRole("button", { name: "Try again" }));

      expect(within(drawer).getByRole("status")).toHaveTextContent("Refreshing…");
      expect(within(drawer).getByRole("button", { name: "Try again" })).toBeDisabled();

      await waitFor(() => expect(within(drawer).getByRole("status")).toHaveTextContent("Couldn't refresh this booking. Showing saved details."));
      expect(within(drawer).getByRole("button", { name: "Try again" })).toBeEnabled();
      expect(within(drawer).getByText("Omar Haddad")).toBeInTheDocument();
    });

    it("shows the booking as not available when the refresh finds it is no longer theirs", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking", new ApiError("FORBIDDEN", "Not a participant", "NOT_A_PARTICIPANT"));
      await refreshBooking(app);

      expect(await screen.findByRole("heading", { name: "This page isn't available" })).toBeInTheDocument();
      expect(screen.queryByRole("dialog", { name: "Booking details" })).not.toBeInTheDocument();
      expect(screen.queryByText("Omar Haddad")).not.toBeInTheDocument();

      // A later failed refresh must not bring the old booking back.
      app.api.control.failNext("getBooking");
      await refreshBooking(app);
      expect(screen.getByRole("heading", { name: "This page isn't available" })).toBeInTheDocument();
      expect(screen.queryByText("Omar Haddad")).not.toBeInTheDocument();
    });

    it("shows the booking as not available when the refresh finds it no longer exists", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking", new ApiError("NOT_FOUND", "Booking not found"));
      await refreshBooking(app);

      expect(await screen.findByRole("heading", { name: "This page isn't available" })).toBeInTheDocument();
      expect(screen.queryByText("Omar Haddad")).not.toBeInTheDocument();
    });

    it("does not show the previous booking when the next one fails to load", async () => {
      const app = await openTent();
      app.api.control.failNext("getBooking");
      await app.router.navigate("/bookings/b2?as=renter");

      expect(await screen.findByRole("heading", { name: "Couldn't load bookings" })).toBeInTheDocument();
      expect(screen.queryByRole("dialog", { name: "Booking details" })).not.toBeInTheDocument();
    });

    it("shows the booking as not available when the refresh returns someone else's booking", async () => {
      const app = await openTent();
      const tent = app.api.control.db.bookings.find((item) => item.id === "b1");
      if (!tent) throw new Error("seed booking b1 missing");
      tent.renterId = "someone-else";
      await refreshBooking(app);

      expect(await screen.findByRole("heading", { name: "This page isn't available" })).toBeInTheDocument();
      expect(screen.queryByText("Omar Haddad")).not.toBeInTheDocument();
    });
  });

  it("says the bookings couldn't load when the first load of a booking fails, and tries again", async () => {
    const api = createFakeApi();
    api.control.failNext("getBooking");
    const { user } = renderApp({ route: "/bookings/b1?as=renter", api });

    expect(await screen.findByRole("heading", { name: "Couldn't load bookings" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    const drawer = await screen.findByRole("dialog", { name: "Booking details" });
    expect(within(drawer).getByText("Omar Haddad")).toBeInTheDocument();
  });
});
