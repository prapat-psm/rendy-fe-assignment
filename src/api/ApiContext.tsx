import { createContext, useContext, type ReactNode } from "react";
import type { LendlotApi } from "./client";

const ApiContext = createContext<LendlotApi | null>(null);

export function ApiProvider({ api, children }: { api: LendlotApi; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useApi(): LendlotApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error("useApi must be used inside <ApiProvider>");
  return api;
}
