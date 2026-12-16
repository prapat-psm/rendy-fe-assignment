import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createFakeApi } from "@/api";
import { App } from "./app/App";
import "./styles/global.css";

// No backend yet: the in-memory fake answers with a realistic delay.
// `?latency=0` makes it instant, `?latency=1500` makes races easy to see.
const latency = Number(new URLSearchParams(window.location.search).get("latency") ?? "350");
const api = createFakeApi({ latencyMs: Number.isFinite(latency) ? latency : 350 });

// For QA in the browser console: `lendlot.control.failNext("getBooking")`, `lendlot.control.db`, ...
if (import.meta.env.DEV) (window as unknown as { lendlot: typeof api }).lendlot = api;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App api={api} />
  </StrictMode>,
);
