import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test-utils";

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
