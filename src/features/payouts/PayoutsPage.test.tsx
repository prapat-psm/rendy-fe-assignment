import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test-utils";

describe("PayoutsPage", () => {
  it("adds a bank account", async () => {
    const { user, api } = renderApp({ route: "/account/payouts" });
    await user.click(await screen.findByRole("button", { name: "Add bank account" }));

    await user.selectOptions(screen.getByLabelText("Bank"), "City Union Bank");
    await user.type(screen.getByRole("textbox", { name: "Account number" }), "0123456789");
    await user.click(screen.getByRole("button", { name: "Add account" }));

    const list = screen.getByRole("list", { name: "Bank accounts" });
    expect(await within(list).findByText("City Union Bank")).toBeInTheDocument();
    expect(api.control.db.bankAccounts).toHaveLength(2);
    expect(api.control.db.bankAccounts[1]).toMatchObject({ holderName: "Maya Chen", accountNumberLast4: "6789" });
  });

  it("removes a bank account after confirming", async () => {
    const { user, api } = renderApp({ route: "/account/payouts" });
    await user.click(await screen.findByRole("button", { name: "Remove Northern Commerce Bank account ending 4821" }));
    await user.click(screen.getByRole("button", { name: "Remove account" }));
    expect(await screen.findByText("Bank account removed")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(await screen.findByText("No bank account yet")).toBeInTheDocument();
    expect(api.control.db.bankAccounts).toHaveLength(0);
  });

  describe("accessible pop-ups (FE-3)", () => {
    it("Add a bank account: named modal dialog, focus on Bank, Tab stays inside, Escape closes and returns focus", async () => {
      const { user } = renderApp({ route: "/account/payouts" });
      const opener = await screen.findByRole("button", { name: "Add bank account" });
      await user.click(opener);

      const dialog = screen.getByRole("dialog", { name: "Add a bank account" });
      expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(screen.getByLabelText("Bank")).toHaveFocus();

      screen.getByRole("button", { name: "Add account" }).focus();
      await user.tab();
      expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(opener).toHaveFocus();
    });

    it("Add a bank account: Escape does nothing while the account is being saved", async () => {
      const { user, api } = renderApp({ route: "/account/payouts" });
      api.control.setLatency(1000, "addBankAccount");
      await user.click(await screen.findByRole("button", { name: "Add bank account" }));
      await user.selectOptions(screen.getByLabelText("Bank"), "City Union Bank");
      await user.type(screen.getByRole("textbox", { name: "Account number" }), "0123456789");
      await user.click(screen.getByRole("button", { name: "Add account" }));

      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog", { name: "Add a bank account" })).toBeInTheDocument();
    });

    it("Remove this bank account?: named and described dialog, focus on Cancel, shared Buttons, Escape keeps the account", async () => {
      const { user, api } = renderApp({ route: "/account/payouts" });
      const opener = await screen.findByRole("button", { name: "Remove Northern Commerce Bank account ending 4821" });
      await user.click(opener);

      const dialog = screen.getByRole("dialog", { name: "Remove this bank account?" });
      expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(dialog).toHaveAccessibleDescription(/Payouts to Northern Commerce Bank ending 4821 will stop/);
      const cancel = within(dialog).getByRole("button", { name: "Cancel" });
      expect(cancel).toHaveFocus();
      expect(cancel).toHaveClass("btn", "btn--secondary", "btn--m");
      expect(within(dialog).getByRole("button", { name: "Remove account" })).toHaveClass("btn", "btn--destructive", "btn--m");

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(opener).toHaveFocus();
      expect(api.control.db.bankAccounts).toHaveLength(1);
    });

    it("Bank account removed: takes focus from the closing confirm, and hands it to Add bank account on close", async () => {
      const { user } = renderApp({ route: "/account/payouts" });
      await user.click(await screen.findByRole("button", { name: "Remove Northern Commerce Bank account ending 4821" }));
      await user.click(screen.getByRole("button", { name: "Remove account" }));

      const dialog = await screen.findByRole("dialog", { name: "Bank account removed" });
      expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(dialog).toHaveAccessibleDescription("We won't send payouts to it any more.");
      expect(within(dialog).getByRole("button", { name: "Done" })).toHaveFocus();

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      // The row that started the flow is gone, so focus goes to the page's main action.
      expect(screen.getByRole("button", { name: "Add bank account" })).toHaveFocus();
    });

    it("Remove this bank account?: Escape, Cancel and Close do nothing while the account is being removed", async () => {
      const { user, api } = renderApp({ route: "/account/payouts" });
      api.control.setLatency(1000, "removeBankAccount");
      await user.click(await screen.findByRole("button", { name: "Remove Northern Commerce Bank account ending 4821" }));
      const dialog = screen.getByRole("dialog", { name: "Remove this bank account?" });
      await user.click(within(dialog).getByRole("button", { name: "Remove account" }));

      expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
      expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
      await user.keyboard("{Escape}");
      expect(screen.getByRole("dialog", { name: "Remove this bank account?" })).toBeInTheDocument();
      expect(await screen.findByRole("dialog", { name: "Bank account removed" }, { timeout: 3000 })).toBeInTheDocument();
    });

    it("Remove this bank account?: a failed removal keeps the dialog open with focus inside it", async () => {
      const { user, api } = renderApp({ route: "/account/payouts" });
      api.control.failNext("removeBankAccount");
      await user.click(await screen.findByRole("button", { name: "Remove Northern Commerce Bank account ending 4821" }));
      const dialog = screen.getByRole("dialog", { name: "Remove this bank account?" });
      const remove = within(dialog).getByRole("button", { name: "Remove account" });
      await user.click(remove);

      // The error is announced inside the modal dialog, where screen readers are confined.
      expect(await within(dialog).findByRole("alert")).toHaveTextContent("We couldn't remove that account. Try again.");
      await waitFor(() => expect(remove).toBeEnabled());
      expect(screen.getByRole("dialog", { name: "Remove this bank account?" })).toBeInTheDocument();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
      expect(api.control.db.bankAccounts).toHaveLength(1);
    });

    it("Add a bank account: Close is disabled while saving, like Cancel", async () => {
      const { user, api } = renderApp({ route: "/account/payouts" });
      api.control.setLatency(1000, "addBankAccount");
      await user.click(await screen.findByRole("button", { name: "Add bank account" }));
      const dialog = screen.getByRole("dialog", { name: "Add a bank account" });
      await user.selectOptions(screen.getByLabelText("Bank"), "City Union Bank");
      await user.type(screen.getByRole("textbox", { name: "Account number" }), "0123456789");
      await user.click(screen.getByRole("button", { name: "Add account" }));

      expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
      expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    });
  });
});

