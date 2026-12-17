import { builtinEnvironments, type Environment } from "vitest/environments";

export default {
  name: "jsdom-with-node-fetch",
  transformMode: "web",
  async setup(global, options) {
    // React Router passes AbortSignal to Node's Request, which rejects jsdom's signal.
    const { AbortController, AbortSignal } = global;
    const environment = await builtinEnvironments.jsdom.setup(global, options);
    Object.assign(global, { AbortController, AbortSignal });
    return environment;
  },
} satisfies Environment;
