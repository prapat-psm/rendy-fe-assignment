import { useState } from "react";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import type { LendlotApi } from "@/api";
import { AppProviders } from "./AppProviders";
import { createAppQueryClient } from "./queryClient";
import { appRoutes } from "./routes";

export function App({ api }: { api: LendlotApi }) {
  const [queryClient] = useState(createAppQueryClient);
  const [router] = useState(() => createBrowserRouter(appRoutes));
  return (
    <AppProviders api={api} queryClient={queryClient}>
      <RouterProvider router={router} future={{ v7_startTransition: false }} />
    </AppProviders>
  );
}
