import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ModalPortal } from "./ModalPortal";

describe("ModalPortal", () => {
  // Characterisation tests: the search sheet, SlideOutDrawer and the address delete
  // confirmation rely on this behaviour, so it must not change when dialog mode is added.
  describe("without the dialog option (existing callers)", () => {
    it("portals the children straight into <body> with no wrapper and no dialog role", () => {
      const { container } = render(
        <ModalPortal isOpen>
          <div className="sheet">
            <button type="button">Inside</button>
          </div>
        </ModalPortal>,
      );
      expect(container).toBeEmptyDOMElement();
      expect(document.querySelector("body > .sheet")).not.toBeNull();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("does not move focus and ignores Escape", async () => {
      render(
        <ModalPortal isOpen>
          <button type="button">Inside</button>
        </ModalPortal>,
      );
      expect(document.body).toHaveFocus();
      await userEvent.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "Inside" })).toBeInTheDocument();
    });

    it("renders nothing while closed", () => {
      render(
        <ModalPortal isOpen={false}>
          <button type="button">Inside</button>
        </ModalPortal>,
      );
      expect(screen.queryByRole("button", { name: "Inside" })).not.toBeInTheDocument();
    });

    it("locks scroll while open unless lockScroll is false", () => {
      const { rerender } = render(<ModalPortal isOpen>x</ModalPortal>);
      expect(document.body.style.overflow).toBe("hidden");
      rerender(<ModalPortal isOpen={false}>x</ModalPortal>);
      expect(document.body.style.overflow).toBe("");
      rerender(
        <ModalPortal isOpen lockScroll={false}>
          x
        </ModalPortal>,
      );
      expect(document.body.style.overflow).toBe("");
    });
  });
});
