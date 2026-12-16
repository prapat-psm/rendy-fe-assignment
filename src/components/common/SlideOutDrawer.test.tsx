import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SlideOutDrawer } from "./SlideOutDrawer";

describe("SlideOutDrawer", () => {
  it("is a modal dialog named by its title and takes focus", () => {
    render(
      <SlideOutDrawer isOpen title="Booking details" onClose={() => undefined}>
        <p>Body</p>
      </SlideOutDrawer>,
    );
    const dialog = screen.getByRole("dialog", { name: "Booking details" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();
  });

  it("closes on Escape and from the close button", async () => {
    const onClose = vi.fn();
    render(
      <SlideOutDrawer isOpen title="Booking details" onClose={onClose}>
        <p>Body</p>
      </SlideOutDrawer>,
    );
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("renders nothing while closed", () => {
    render(
      <SlideOutDrawer isOpen={false} title="Booking details" onClose={() => undefined}>
        <p>Body</p>
      </SlideOutDrawer>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
