import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createFakeApi } from "@/api";
import { renderApp } from "@/test-utils";

describe("MyListingsPage", () => {
  it("adds a listing through the wizard", async () => {
    const { user, api } = renderApp({ route: "/lend" });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));

    const wizard = screen.getByRole("dialog", { name: "Add a listing" });
    await user.type(within(wizard).getByRole("textbox", { name: "Title" }), "Folding ladder");
    await user.selectOptions(within(wizard).getByLabelText("Category"), "Tools");
    await user.click(within(wizard).getByRole("button", { name: "Continue" }));
    await user.type(within(wizard).getByRole("textbox", { name: "Daily price" }), "6");
    await user.type(within(wizard).getByRole("textbox", { name: "City" }), "Riverton");
    await user.click(within(wizard).getByRole("button", { name: "Publish listing" }));

    expect(await within(screen.getByRole("list", { name: "Your listings" })).findByText("Folding ladder")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Add a listing" })).not.toBeInTheDocument();
    expect(api.control.db.listings.find((item) => item.title === "Folding ladder")).toMatchObject({ dailyPrice: 6, category: "tools" });
  });

  it("asks for a title before moving on", async () => {
    const { user } = renderApp({ route: "/lend" });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveAccessibleDescription("Give your listing a title");
  });

  it("hides a listing from search", async () => {
    const { user, api } = renderApp({ route: "/lend" });
    await user.click(await screen.findByRole("button", { name: "Hide Cordless drill" }));
    expect(await screen.findByRole("button", { name: "Show Cordless drill" })).toBeInTheDocument();
    expect(api.control.db.listings.find((item) => item.id === "l-drill")?.listed).toBe(false);
  });
});

describe("MyListingsPage: only members with a verified ID can add listings", () => {
  it.each([
    ["unverified", "Verify your ID to start lending"],
    ["pending", "We're still checking your ID"],
    ["rejected", "We couldn't verify your ID"],
  ] as const)("does not open the wizard when the ID is %s, and links to the Trust Center", async (idVerification, title) => {
    const api = createFakeApi({ seed: { user: { idVerification } } });
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));

    const notice = await screen.findByRole("alert");
    expect(within(notice).getByRole("heading", { name: title })).toBeInTheDocument();
    expect(within(notice).getByRole("link", { name: "Go to the Trust Center" })).toHaveAttribute("href", "/trust");
    expect(screen.queryByRole("dialog", { name: "Add a listing" })).not.toBeInTheDocument();
  });

  it("opens the wizard after the member verifies their ID in the Trust Center", async () => {
    const api = createFakeApi({ seed: { user: { idVerification: "unverified" } } });
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    await user.click(await screen.findByRole("link", { name: "Go to the Trust Center" }));
    await user.click(await screen.findByRole("button", { name: "Start ID check" }));
    expect(await within(screen.getByRole("region", { name: "ID verification" })).findByText("Verified")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "My listings" }));
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    expect(await screen.findByRole("dialog", { name: "Add a listing" })).toBeInTheDocument();
  });
});

describe("MyListingsPage: checking the ID with the server", () => {
  it("re-checks a cached unverified ID before turning the member away", async () => {
    const api = createFakeApi({ seed: { user: { idVerification: "pending" } } });
    const { user } = renderApp({ route: "/lend", api });
    await screen.findByRole("list", { name: "Your listings" });
    api.control.db.user = { ...api.control.db.user, idVerification: "verified" };

    await user.click(screen.getByRole("button", { name: "Add listing" }));
    expect(await screen.findByRole("dialog", { name: "Add a listing" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("waits for the profile when Add listing is clicked before it has loaded", async () => {
    const api = createFakeApi({ seed: { user: { idVerification: "unverified" } } });
    api.control.setLatency(200, "getProfile");
    const { user } = renderApp({ route: "/lend", api });
    await user.click(screen.getByRole("button", { name: "Add listing" }));

    expect(await screen.findByRole("heading", { name: "Verify your ID to start lending" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Add a listing" })).not.toBeInTheDocument();
  });

  it("says so, and keeps the wizard closed, when it cannot check the ID", async () => {
    const api = createFakeApi({ seed: { user: { idVerification: "unverified" } } });
    const { user } = renderApp({ route: "/lend", api });
    await screen.findByRole("list", { name: "Your listings" });
    api.control.failAlways("getProfile");

    await user.click(screen.getByRole("button", { name: "Add listing" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't check your account. Please try again.");
    expect(screen.queryByRole("dialog", { name: "Add a listing" })).not.toBeInTheDocument();
  });
});
