import { StrictMode, Suspense, useId, useRef, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ModalPortal, type ModalDialogOptions } from "./ModalPortal";

/** A page with an opener and a dialog that has a title, a description and four buttons. */
function TestDialog({
  onClose,
  options,
  focusSecond = false,
}: {
  onClose?: () => void;
  options?: Partial<ModalDialogOptions>;
  focusSecond?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  const secondRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    onClose?.();
    setOpen(false);
  };
  const resolved: ModalDialogOptions = {
    labelledBy: titleId,
    describedBy: descriptionId,
    onClose: close,
    initialFocusRef: focusSecond ? secondRef : undefined,
    ...options,
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button">Behind</button>
      <ModalPortal isOpen={open} dialog={resolved}>
        <h2 id={titleId}>Edit thing</h2>
        <p id={descriptionId}>Change the thing.</p>
        <button type="button">First</button>
        <button type="button" ref={secondRef}>
          Second
        </button>
        <button type="button" disabled>
          Disabled
        </button>
        <button type="button" onClick={close}>
          Last
        </button>
      </ModalPortal>
    </>
  );
}

async function openDialog(props: Parameters<typeof TestDialog>[0] = {}) {
  const user = userEvent.setup();
  render(<TestDialog {...props} />);
  const opener = screen.getByRole("button", { name: "Open" });
  await user.click(opener);
  return { user, opener };
}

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

  describe("with the dialog option", () => {
    it("is a modal dialog named by its title and described by its text", async () => {
      await openDialog();
      const dialog = screen.getByRole("dialog", { name: "Edit thing" });
      expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(dialog).toHaveAccessibleDescription("Change the thing.");
    });

    it("moves focus to the first focusable element when it opens", async () => {
      await openDialog();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("moves focus to initialFocusRef when given", async () => {
      await openDialog({ focusSecond: true });
      expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
    });

    it("calls onClose on Escape", async () => {
      const onClose = vi.fn();
      const { user } = await openDialog({ onClose });
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("still closes on Escape after focus has dropped to <body>", async () => {
      // Happens when the focused button turns disabled, e.g. a loading submit button.
      const onClose = vi.fn();
      const { user } = await openDialog({ onClose });
      (document.activeElement as HTMLElement).blur();
      expect(document.body).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("ignores Escape when onClose is left out (e.g. while saving)", async () => {
      const { user } = await openDialog({ options: { onClose: undefined } });
      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog", { name: "Edit thing" })).toBeInTheDocument();
    });

    it("wraps Tab from the last control to the first, skipping disabled ones", async () => {
      const { user } = await openDialog();
      await user.tab();
      expect(screen.getByRole("button", { name: "Second" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("wraps Shift+Tab from the first control to the last", async () => {
      const { user } = await openDialog();
      await user.tab({ shift: true });
      expect(screen.getByRole("button", { name: "Last" })).toHaveFocus();
    });

    it("brings Tab back inside when focus has dropped to <body>", async () => {
      const { user } = await openDialog();
      (document.activeElement as HTMLElement).blur();
      await user.tab();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("pulls focus back in when something on the page behind takes it", async () => {
      await openDialog();
      screen.getByRole("button", { name: "Behind", hidden: true }).focus();
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
    });

    it("returns focus to the opener after Escape", async () => {
      const { user, opener } = await openDialog();
      await user.keyboard("{Escape}");
      expect(opener).toHaveFocus();
    });

    it("returns focus to the opener after closing from a button inside", async () => {
      const { user, opener } = await openDialog();
      await user.click(screen.getByRole("button", { name: "Last" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(opener).toHaveFocus();
    });

    it("returns focus to returnFocusRef when the opener may be gone", async () => {
      function WithReturnTarget() {
        const [open, setOpen] = useState(true);
        const targetRef = useRef<HTMLButtonElement>(null);
        return (
          <>
            <button type="button" ref={targetRef}>
              Target
            </button>
            <ModalPortal isOpen={open} dialog={{ labelledBy: "done-title", onClose: () => setOpen(false), returnFocusRef: targetRef }}>
              <h2 id="done-title">Done dialog</h2>
              <button type="button">OK</button>
            </ModalPortal>
          </>
        );
      }
      const user = userEvent.setup();
      render(<WithReturnTarget />);
      expect(screen.getByRole("button", { name: "OK" })).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(screen.getByRole("button", { name: "Target" })).toHaveFocus();
    });

    it("lets only the innermost of two open dialogs handle Escape and Tab", async () => {
      const outerClose = vi.fn();
      const innerClose = vi.fn();
      const user = userEvent.setup();
      render(
        <>
          <ModalPortal isOpen dialog={{ labelledBy: "outer", onClose: outerClose }}>
            <h2 id="outer">Outer</h2>
            <button type="button">Outer button</button>
          </ModalPortal>
          <ModalPortal isOpen dialog={{ labelledBy: "inner", onClose: innerClose }}>
            <h2 id="inner">Inner</h2>
            <button type="button">Inner button</button>
          </ModalPortal>
        </>,
      );
      expect(screen.getByRole("button", { name: "Inner button" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "Inner button" })).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(innerClose).toHaveBeenCalledTimes(1);
      expect(outerClose).not.toHaveBeenCalled();
    });

    it("returns focus to the opener under StrictMode", async () => {
      const user = userEvent.setup();
      render(
        <StrictMode>
          <TestDialog />
        </StrictMode>,
      );
      const opener = screen.getByRole("button", { name: "Open" });
      await user.click(opener);
      expect(screen.getByRole("button", { name: "First" })).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(opener).toHaveFocus();
    });

    it("returns focus to the opener when a child takes focus itself (autoFocus)", async () => {
      function AutoFocusDialog() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
            <ModalPortal isOpen={open} dialog={{ labelledBy: "af", onClose: () => setOpen(false) }}>
              <h2 id="af">Auto focus</h2>
              <button type="button">First</button>
              <input aria-label="Name" autoFocus />
            </ModalPortal>
          </>
        );
      }
      const user = userEvent.setup();
      render(<AutoFocusDialog />);
      const opener = screen.getByRole("button", { name: "Open" });
      await user.click(opener);
      expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(opener).toHaveFocus();
    });

    it("returns focus to the opener when the opening render was thrown away (Suspense)", async () => {
      let resolve!: () => void;
      let suspended = true;
      const gate = new Promise<void>((done) => {
        resolve = () => {
          suspended = false;
          done();
        };
      });
      function SuspendsOnce() {
        if (suspended) throw gate;
        return <button type="button">Loaded</button>;
      }
      function SuspenseDialog() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Open
            </button>
            <button type="button">Elsewhere</button>
            <Suspense fallback={<p>Loading</p>}>
              <ModalPortal isOpen={open} dialog={{ labelledBy: "sus", onClose: () => setOpen(false) }}>
                <h2 id="sus">Suspends</h2>
                {open ? <SuspendsOnce /> : null}
              </ModalPortal>
            </Suspense>
          </>
        );
      }
      const user = userEvent.setup();
      render(<SuspenseDialog />);
      const opener = screen.getByRole("button", { name: "Open" });
      await user.click(opener);
      expect(await screen.findByText("Loading")).toBeInTheDocument();
      // Focus moves elsewhere while the dialog is still loading. It was still opened from "Open".
      screen.getByRole("button", { name: "Elsewhere" }).focus();
      resolve();
      expect(await screen.findByRole("button", { name: "Loaded" })).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(opener).toHaveFocus();
    });

    it("forgets a dialog that unmounts while open, so the next one handles Escape", async () => {
      const firstClose = vi.fn();
      const secondClose = vi.fn();
      const user = userEvent.setup();
      const { rerender } = render(
        <>
          <ModalPortal key="a" isOpen dialog={{ labelledBy: "a", onClose: firstClose }}>
            <h2 id="a">A</h2>
            <button type="button">A button</button>
          </ModalPortal>
        </>,
      );
      rerender(
        <>
          <ModalPortal key="b" isOpen dialog={{ labelledBy: "b", onClose: secondClose }}>
            <h2 id="b">B</h2>
            <button type="button">B button</button>
          </ModalPortal>
        </>,
      );
      expect(screen.getByRole("button", { name: "B button" })).toHaveFocus();
      await user.keyboard("{Escape}");
      expect(secondClose).toHaveBeenCalledTimes(1);
      expect(firstClose).not.toHaveBeenCalled();
    });

    it("leaves controls in a disabled fieldset out of the Tab cycle and counts plaintext-only contenteditable", async () => {
      const user = userEvent.setup();
      render(
        <ModalPortal isOpen dialog={{ labelledBy: "fs" }}>
          <h2 id="fs">Fieldset</h2>
          <button type="button">Start</button>
          <fieldset disabled>
            <input aria-label="Locked" />
          </fieldset>
          <div contentEditable="plaintext-only" aria-label="Notes" role="textbox" suppressContentEditableWarning />
        </ModalPortal>,
      );
      expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("textbox", { name: "Notes" })).toHaveFocus();
      await user.tab();
      expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
    });

    it("lets focus go to content outside marked with data-modal-allow-focus (e.g. a portalled popover)", async () => {
      render(
        <>
          <div data-modal-allow-focus="">
            <button type="button">In popover</button>
          </div>
          <ModalPortal isOpen dialog={{ labelledBy: "pop" }}>
            <h2 id="pop">With popover</h2>
            <button type="button">Inside</button>
          </ModalPortal>
        </>,
      );
      expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
      screen.getByRole("button", { name: "In popover", hidden: true }).focus();
      expect(screen.getByRole("button", { name: "In popover", hidden: true })).toHaveFocus();
    });

    it("brings lost focus back in on the next render (focused button was disabled while busy)", async () => {
      function BusyDialog() {
        const [busy, setBusy] = useState(false);
        return (
          <ModalPortal isOpen dialog={{ labelledBy: "busy" }}>
            <h2 id="busy">Busy</h2>
            <button type="button" disabled={busy}>
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={() => setBusy(true)}>
              Save
            </button>
            <button type="button" hidden onClick={() => setBusy(false)}>
              Finish
            </button>
          </ModalPortal>
        );
      }
      render(<BusyDialog />);
      const save = screen.getByRole("button", { name: "Save" });
      // Browsers drop focus to <body> when the focused button becomes disabled; jsdom keeps it
      // on the disabled button, so drop it by hand and click without moving focus.
      save.focus();
      save.blur();
      fireEvent.click(save);
      expect(save).toBeDisabled();
      // Nothing is focusable while busy, so focus waits on the dialog itself, not <body>.
      expect(screen.getByRole("dialog", { name: "Busy" })).toHaveFocus();
      // The request fails: the dialog re-renders with its buttons enabled again.
      act(() => screen.getByRole("button", { name: "Finish", hidden: true }).click());
      expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    });
  });
});
