import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { Input } from "./Input";

function Controlled() {
  const [value, setValue] = useState("");
  return <Input label="City" hint="Where renters pick it up" value={value} onChange={(event) => setValue(event.target.value)} />;
}

describe("Input", () => {
  it("is labelled and described by its hint", async () => {
    render(<Controlled />);
    const input = screen.getByRole("textbox", { name: "City" });
    expect(input).toHaveAccessibleDescription("Where renters pick it up");
    await userEvent.type(input, "Riverton");
    expect(input).toHaveValue("Riverton");
  });

  it("marks itself invalid and announces the error", () => {
    render(<Input label="City" error="City is required" value="" onChange={() => undefined} />);
    const input = screen.getByRole("textbox", { name: "City" });
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("City is required");
  });
});
