import { screen, within } from "@testing-library/react";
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
});
