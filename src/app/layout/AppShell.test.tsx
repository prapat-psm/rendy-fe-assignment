import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test-utils";

describe("AppShell search", () => {
  it("Apply searches, closes the panel and summarises the search in the header", async () => {
    const { user, router } = renderApp({ route: "/" });
    expect(await screen.findByText("Lakeside 4-person tent")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Search listings" }));
    await user.type(screen.getByRole("searchbox", { name: "Keyword" }), "lens");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText("Portrait lens 85mm")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?q=lens");
    expect(screen.queryByRole("dialog", { name: "Search and filters" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: "Search listings" })).getByText("lens")).toBeInTheDocument();
  });

  it("a category link filters the results", async () => {
    const { user, router } = renderApp({ route: "/" });
    await user.click(await screen.findByRole("link", { name: "Cameras" }));
    expect(router.state.location.search).toBe("?category=cameras");
    expect(await screen.findByText("Mirrorless camera kit")).toBeInTheDocument();
    expect(screen.queryByText("Lakeside 4-person tent")).not.toBeInTheDocument();
  });
});
