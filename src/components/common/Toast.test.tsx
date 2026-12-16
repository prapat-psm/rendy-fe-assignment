import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "./Toast";

function Trigger({ tone }: { tone: "success" | "error" }) {
  const toast = useToast();
  return (
    <button type="button" onClick={() => (tone === "success" ? toast.success("Saved") : toast.error("Failed"))}>
      Go
    </button>
  );
}

describe("Toast", () => {
  it("announces success politely and errors as alerts", () => {
    render(
      <ToastProvider>
        <Trigger tone="success" />
      </ToastProvider>,
    );
    act(() => screen.getByRole("button", { name: "Go" }).click());
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
  });

  it("dismisses itself after five seconds", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger tone="error" />
      </ToastProvider>,
    );
    act(() => screen.getByRole("button", { name: "Go" }).click());
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
