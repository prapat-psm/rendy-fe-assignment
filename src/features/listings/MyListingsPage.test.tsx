import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError, createFakeApi } from "@/api";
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

type User = ReturnType<typeof renderApp>["user"];

const publishFoldingLadder = async (user: User) => {
  const wizard = screen.getByRole("dialog", { name: "Add a listing" });
  await user.type(within(wizard).getByRole("textbox", { name: "Title" }), "Folding ladder");
  await user.click(within(wizard).getByRole("button", { name: "Continue" }));
  await user.type(within(wizard).getByRole("textbox", { name: "Daily price" }), "6");
  await user.type(within(wizard).getByRole("textbox", { name: "City" }), "Riverton");
  await user.click(within(wizard).getByRole("button", { name: "Publish listing" }));
  return wizard;
};

describe("MyListingsPage: the API refuses an unverified email", () => {
  const unverifiedEmail = () => createFakeApi({ seed: { user: { emailVerified: false } } });

  it("explains it when publishing, keeps the wizard open, and does not show the generic error", async () => {
    const api = unverifiedEmail();
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    const wizard = await publishFoldingLadder(user);

    const notice = await within(wizard).findByRole("alert");
    expect(within(notice).getByRole("heading", { name: "Verify your email to manage listings" })).toBeInTheDocument();
    expect(within(notice).getByRole("link", { name: "Verify your email" })).toHaveAttribute("href", "/account/verify-email");
    expect(screen.queryByText("Something went wrong. Please try again.")).not.toBeInTheDocument();
    expect(api.control.db.listings.some((item) => item.title === "Folding ladder")).toBe(false);
  });

  it("explains it when saving an edit", async () => {
    const { user } = renderApp({ route: "/lend", api: unverifiedEmail() });
    await user.click(await screen.findByRole("button", { name: "Edit Cordless drill" }));
    const wizard = screen.getByRole("dialog", { name: "Edit listing" });
    await user.click(within(wizard).getByRole("button", { name: "Continue" }));
    await user.click(within(wizard).getByRole("button", { name: "Save changes" }));

    expect(await within(wizard).findByRole("link", { name: "Verify your email" })).toHaveAttribute("href", "/account/verify-email");
    expect(screen.queryByText("Something went wrong. Please try again.")).not.toBeInTheDocument();
  });

  it("explains it when hiding, and the listing stays listed", async () => {
    const api = unverifiedEmail();
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Hide Cordless drill" }));

    const notice = await screen.findByRole("alert");
    expect(within(notice).getByRole("link", { name: "Verify your email" })).toHaveAttribute("href", "/account/verify-email");
    expect(screen.queryByText("Something went wrong. Please try again.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide Cordless drill" })).toBeInTheDocument();
    expect(api.control.db.listings.find((item) => item.id === "l-drill")?.listed).toBe(true);
  });

  it("clears the email notice when the wizard is opened again", async () => {
    const { user } = renderApp({ route: "/lend", api: unverifiedEmail() });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    const wizard = await publishFoldingLadder(user);
    await within(wizard).findByRole("link", { name: "Verify your email" });
    await user.click(within(wizard).getByRole("button", { name: "Close" }));

    await user.click(screen.getByRole("button", { name: "Add listing" }));
    expect(screen.queryByRole("link", { name: "Verify your email" })).not.toBeInTheDocument();
  });

  it("keeps the generic message for other failures", async () => {
    const { user, api } = renderApp({ route: "/lend" });
    api.control.failNext("createListing");
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    await publishFoldingLadder(user);

    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Verify your email" })).not.toBeInTheDocument();
  });
});

describe("MyListingsPage: publishing after verifying the email", () => {
  it("publishes straight after verifying, without signing out and in", async () => {
    const api = createFakeApi({ seed: { user: { emailVerified: false } } });
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    const wizard = await publishFoldingLadder(user);

    await user.click(await within(wizard).findByRole("link", { name: "Verify your email" }));
    await user.click(await screen.findByRole("button", { name: "Verify email" }));
    expect(await screen.findByRole("heading", { name: "Your email is verified" })).toBeInTheDocument();
    expect(api.control.db.session.emailVerified).toBe(true);

    await user.click(screen.getByRole("link", { name: "My listings" }));
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    await publishFoldingLadder(user);
    expect(await within(screen.getByRole("list", { name: "Your listings" })).findByText("Folding ladder")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Verify your email" })).not.toBeInTheDocument();
  });
});

describe("MyListingsPage: a session older than the email verification", () => {
  it("re-issues the session once and publishes when the email was verified elsewhere", async () => {
    const api = createFakeApi({ seed: { user: { emailVerified: false } } });
    api.control.db.user = { ...api.control.db.user, emailVerified: true };
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    await publishFoldingLadder(user);

    expect(await within(screen.getByRole("list", { name: "Your listings" })).findByText("Folding ladder")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Verify your email" })).not.toBeInTheDocument();
    expect(api.control.calls("refreshSession")).toHaveLength(1);
    expect(api.control.calls("createListing")).toHaveLength(2);
  });

  it("does not retry when the re-issued session is still unverified", async () => {
    const api = createFakeApi({ seed: { user: { emailVerified: false } } });
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Add listing" }));
    const wizard = await publishFoldingLadder(user);

    expect(await within(wizard).findByRole("link", { name: "Verify your email" })).toBeInTheDocument();
    expect(api.control.calls("createListing")).toHaveLength(1);
  });

  it("shows the verify-email notice when re-issuing the session fails", async () => {
    const api = createFakeApi({ seed: { user: { emailVerified: false } } });
    api.control.db.user = { ...api.control.db.user, emailVerified: true };
    api.control.failNext("refreshSession");
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Hide Cordless drill" }));

    expect(await screen.findByRole("link", { name: "Verify your email" })).toBeInTheDocument();
    expect(api.control.calls("updateListing")).toHaveLength(1);
  });

  it("hides a listing after re-issuing a session older than the email verification", async () => {
    const api = createFakeApi({ seed: { user: { emailVerified: false } } });
    api.control.db.user = { ...api.control.db.user, emailVerified: true };
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Hide Cordless drill" }));

    expect(await screen.findByRole("button", { name: "Show Cordless drill" })).toBeInTheDocument();
    expect(api.control.calls("updateListing")).toHaveLength(2);
  });

  it("retries only once, even if the write is refused again after the refresh", async () => {
    const api = createFakeApi({ seed: { user: { emailVerified: false } } });
    api.control.db.user = { ...api.control.db.user, emailVerified: true };
    api.control.failNext("updateListing", new ApiError("FORBIDDEN", "Verify your email", "EMAIL_NOT_VERIFIED"), 2);
    const { user } = renderApp({ route: "/lend", api });
    await user.click(await screen.findByRole("button", { name: "Hide Cordless drill" }));

    expect(await screen.findByRole("link", { name: "Verify your email" })).toBeInTheDocument();
    expect(api.control.calls("updateListing")).toHaveLength(2);
    expect(api.control.calls("refreshSession")).toHaveLength(1);
  });
});

// The ID check marks Add listing busy while it waits for the server; it is done when the button is enabled again.
const checkFinished = () =>
  waitFor(() => expect(screen.getByRole("button", { name: "Add listing", hidden: true })).toBeEnabled());

describe("MyListingsPage: an ID check that answers late", () => {
  it("does not replace a wizard the member opened while the ID was still being checked", async () => {
    const api = createFakeApi({ seed: { user: { idVerification: "pending" } } });
    const { user } = renderApp({ route: "/lend", api });
    await screen.findByRole("list", { name: "Your listings" });
    api.control.db.user = { ...api.control.db.user, idVerification: "verified" };
    api.control.setLatency(200, "getProfile");

    await user.click(screen.getByRole("button", { name: "Add listing" }));
    await user.click(screen.getByRole("button", { name: "Edit Cordless drill" }));
    await checkFinished();

    expect(screen.getByRole("dialog", { name: "Edit listing" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Add a listing" })).not.toBeInTheDocument();
  });

  it("does not open Add a listing on its own after the member opened and closed another wizard meanwhile", async () => {
    const api = createFakeApi({ seed: { user: { idVerification: "pending" } } });
    const { user } = renderApp({ route: "/lend", api });
    await screen.findByRole("list", { name: "Your listings" });
    api.control.db.user = { ...api.control.db.user, idVerification: "verified" };
    api.control.setLatency(200, "getProfile");

    await user.click(screen.getByRole("button", { name: "Add listing" }));
    await user.click(screen.getByRole("button", { name: "Edit Cordless drill" }));
    await user.click(within(screen.getByRole("dialog", { name: "Edit listing" })).getByRole("button", { name: "Close" }));
    await checkFinished();

    expect(screen.queryByRole("dialog", { name: "Add a listing" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add listing" })).toBeEnabled();
  });
});
