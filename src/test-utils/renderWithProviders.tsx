import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryRouter, type RouteObject } from "react-router-dom";
import { vi } from "vitest";
import { createFakeApi, type FakeApi } from "@/api";
import { AppProviders } from "@/app/AppProviders";
import { appRoutes } from "@/app/routes";
import { ToastProvider } from "@/components/common/Toast";

export interface RenderOptions {
  /** The URL to start on. */
  route?: string;
  /** The fake backend. Create one with `createFakeApi({ seed, latencyMs })` to change what it returns. */
  api?: FakeApi;
  queryClient?: QueryClient;
}

export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

function renderRoutes(routes: RouteObject[], { route = "/", api = createFakeApi(), queryClient = createTestQueryClient() }: RenderOptions) {
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  // Works with real and fake timers: user-event waits between keystrokes.
  const user = userEvent.setup({
    advanceTimers: (ms) => {
      if (vi.isFakeTimers()) vi.advanceTimersByTime(ms);
    },
  });
  const result = render(
    <AppProviders api={api} queryClient={queryClient}>
      <RouterProvider router={router} future={{ v7_startTransition: false }} />
    </AppProviders>,
  );
  return { ...result, api, queryClient, router, user };
}

/** Renders one component on any URL, with the API, React Query, a router and toasts. */
export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}) {
  return renderRoutes([{ path: "*", element: <ToastProvider>{ui}</ToastProvider> }], options);
}

/** Renders the whole app (header, search, every page) at `options.route`. */
export function renderApp(options: RenderOptions = {}) {
  return renderRoutes(appRoutes, options);
}
