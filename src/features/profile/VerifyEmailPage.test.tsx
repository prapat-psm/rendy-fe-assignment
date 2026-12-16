import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createFakeApi, type SessionClaims } from "@/api";
import { renderApp } from "@/test-utils";
import { sessionQueryKey } from "./useProfile";

describe("VerifyEmailPage", () => {
  const unverifiedEmail = () => createFakeApi({ seed: { user: { emailVerified: false } } });

  it("updates the session the app has cached, so other pages see the verified email", async () => {
    const api = unverifiedEmail();
    const { user, queryClient } = renderApp({ route: "/account/verify-email", api });
    // As on a real visit: the app already holds the claims issued at sign-in, with the email unverified.
    queryClient.setQueryData<SessionClaims>(sessionQueryKey, await api.getSession());
    expect(queryClient.getQueryData<SessionClaims>(sessionQueryKey)?.emailVerified).toBe(false);
    await user.click(await screen.findByRole("button", { name: "Verify email" }));

    await screen.findByRole("heading", { name: "Your email is verified" });
    expect(queryClient.getQueryData<SessionClaims>(sessionQueryKey)?.emailVerified).toBe(true);
  });

  it("still confirms the email when re-issuing the session fails", async () => {
    const api = unverifiedEmail();
    api.control.failNext("refreshSession");
    const { user } = renderApp({ route: "/account/verify-email", api });
    await user.click(await screen.findByRole("button", { name: "Verify email" }));

    expect(await screen.findByRole("heading", { name: "Your email is verified" })).toBeInTheDocument();
    expect(screen.queryByText("That didn't work. Try again.")).not.toBeInTheDocument();
  });
});
