import { act, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test-utils";

const keywordField = () => screen.getByRole<HTMLInputElement>("searchbox", { name: "Keyword" });
const headerTrigger = () => screen.getByRole("button", { name: "Search listings" });

describe("FE-1: header search follows the page when the visitor moves", () => {
  it("Back and Forward update the field and the header", async () => {
    const { user, router } = renderApp({ route: "/" });
    await screen.findByText("Lakeside 4-person tent");

    await user.click(headerTrigger());
    await user.type(keywordField(), "lens");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Portrait lens 85mm");
    expect(router.state.location.search).toBe("?q=lens");

    await user.click(headerTrigger());
    await user.clear(keywordField());
    await user.type(keywordField(), "tent");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("Lakeside 4-person tent");
    expect(router.state.location.search).toBe("?q=tent");

    await act(() => router.navigate(-1));
    expect(router.state.location.search).toBe("?q=lens");
    expect(within(headerTrigger()).getByText("lens")).toBeInTheDocument();
    await user.click(headerTrigger());
    expect(keywordField()).toHaveValue("lens");

    await act(() => router.navigate(1));
    expect(router.state.location.search).toBe("?q=tent");
    expect(keywordField()).toHaveValue("tent");
  });

  it("a category link resets the field to match the page", async () => {
    const { user, router } = renderApp({ route: "/?q=lens" });
    await screen.findByText("Portrait lens 85mm");

    await user.click(headerTrigger());
    expect(keywordField()).toHaveValue("lens");
    await user.click(screen.getByRole("link", { name: "Cameras" }));
    expect(router.state.location.search).toBe("?category=cameras");
    expect(keywordField()).toHaveValue("");
    expect(within(headerTrigger()).getByText("Search for anything")).toBeInTheDocument();
  });
});
