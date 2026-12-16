import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test-utils";
import { createFakeApi } from "@/api";

describe("AddressListCard", () => {
  it("lists the default address first", async () => {
    renderApp({ route: "/account/addresses" });
    const items = within(await screen.findByRole("list", { name: "Saved addresses" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Home");
    expect(items[0]).toHaveTextContent("Default");
    expect(screen.getByText("2 saved addresses")).toBeInTheDocument();
  });

  it("makes another address the default", async () => {
    const { user, api } = renderApp({ route: "/account/addresses" });
    await user.click(await screen.findByRole("button", { name: "Use Studio as default" }));
    const items = within(screen.getByRole("list", { name: "Saved addresses" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Studio");
    expect(await screen.findByRole("button", { name: "Use Home as default" })).toBeInTheDocument();
    expect(api.control.db.addresses.find((item) => item.id === "a-work")?.isDefault).toBe(true);
  });

  it("deletes an address after confirming", async () => {
    const { user } = renderApp({ route: "/account/addresses" });
    await user.click(await screen.findByRole("button", { name: "Delete Studio" }));
    await user.click(screen.getByRole("button", { name: "Delete address" }));
    expect(await screen.findByText("Address deleted")).toBeInTheDocument();
    expect(screen.queryByText("Studio")).not.toBeInTheDocument();
  });
});

describe("AddressListCard: a failed refresh never undoes a saved change", () => {
  it("keeps the new default when the refresh after saving fails", async () => {
    const { user, api } = renderApp({ route: "/account/addresses" });
    const button = await screen.findByRole("button", { name: "Use Studio as default" });
    api.control.failNext("getProfile");
    api.control.failNext("listAddresses");
    await user.click(button);
    await screen.findByRole("button", { name: "Use Home as default" });
    const items = within(screen.getByRole("list", { name: "Saved addresses" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Studio");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.control.db.addresses.find((item) => item.isDefault)?.id).toBe("a-work");
  });

  it("removes a deleted address even when the refresh after deleting fails", async () => {
    const { user, api } = renderApp({ route: "/account/addresses" });
    await user.click(await screen.findByRole("button", { name: "Delete Studio" }));
    api.control.failNext("getProfile");
    api.control.failNext("listAddresses");
    await user.click(screen.getByRole("button", { name: "Delete address" }));
    expect(await screen.findByText("Address deleted")).toBeInTheDocument();
    expect(screen.queryByText("We couldn't delete this address")).not.toBeInTheDocument();
    expect(screen.queryByText("Studio")).not.toBeInTheDocument();
    expect(screen.getByText("1 saved address")).toBeInTheDocument();
    expect(api.control.db.addresses.map((item) => item.id)).toEqual(["a-home"]);
  });
});

describe("AddressListCard: overlapping actions and stale versions", () => {
  it("disables every row action while a new default is being saved", async () => {
    const api = createFakeApi();
    api.control.setLatency(200, "updateAddress");
    const { user } = renderApp({ route: "/account/addresses", api });
    await user.click(await screen.findByRole("button", { name: "Use Studio as default" }));
    expect(screen.getByRole("button", { name: "Delete Home" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete Studio" })).toBeDisabled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Delete Home" })).toBeEnabled(), { timeout: 2000 });
  });

  it("reloads the list and explains when a delete hits a stale version", async () => {
    const { user, api } = renderApp({ route: "/account/addresses" });
    await user.click(await screen.findByRole("button", { name: "Delete Studio" }));
    // Someone else changed Studio in another tab.
    api.control.db.addresses = api.control.db.addresses.map((item) =>
      item.id === "a-work" ? { ...item, label: "Workshop", version: item.version + 1 } : item,
    );
    await user.click(screen.getByRole("button", { name: "Delete address" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This address was changed somewhere else. We've refreshed it, please try again.");
    expect(await screen.findByRole("button", { name: "Delete Workshop" })).toBeInTheDocument();
  });
});

describe("AddressListCard: load errors and the delete dialog", () => {
  it("shows a load error with Try again instead of the empty state", async () => {
    const api = createFakeApi();
    api.control.failNext("listAddresses");
    const { user } = renderApp({ route: "/account/addresses", api });
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't load your addresses.");
    expect(screen.queryByText("You haven't saved an address yet.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("list", { name: "Saved addresses" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps the list on screen and ignores Escape while a delete is running", async () => {
    const api = createFakeApi();
    api.control.setLatency(200, "deleteAddress");
    const { user } = renderApp({ route: "/account/addresses", api });
    await user.click(await screen.findByRole("button", { name: "Delete Studio" }));
    await user.click(screen.getByRole("button", { name: "Delete address" }));
    expect(screen.getByRole("list", { name: "Saved addresses" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog", { name: "Delete this address?" })).toBeInTheDocument();
    expect(await screen.findByText("Address deleted", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
