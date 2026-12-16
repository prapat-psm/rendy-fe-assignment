import type { ApiMethod, LendlotApi } from "../client";
import { BANK_NAMES } from "../banks";
import { ApiError, networkError } from "../errors";
import type { Address, Listing, Profile } from "../types";
import { createSeed, sessionFor, type FakeDb, type SeedOverrides } from "./seed";

export interface FakeApiOptions {
  /** Delay before every response, in ms. 0 answers on the next microtask. */
  latencyMs?: number;
  seed?: SeedOverrides;
}

export interface ApiCall {
  method: ApiMethod;
  args: unknown[];
}

export interface FakeApiControl {
  /** The live backing store. Tests may read or change it. */
  readonly db: FakeDb;
  setLatency(ms: number, method?: ApiMethod): void;
  /** The next `times` calls to `method` reject with `error` (a network error by default). */
  failNext(method: ApiMethod, error?: ApiError, times?: number): void;
  failAlways(method: ApiMethod, error?: ApiError): void;
  clearFailures(method?: ApiMethod): void;
  calls(method?: ApiMethod): ApiCall[];
}

export type FakeApi = LendlotApi & { control: FakeApiControl };

const PAGE_SIZE = 12;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const wait = (ms: number) => (ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

const clone = <T,>(value: T): T => (value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T));

export function createFakeApi(options: FakeApiOptions = {}): FakeApi {
  const db = createSeed(options.seed);
  let defaultLatency = options.latencyMs ?? 0;
  const latencyByMethod = new Map<ApiMethod, number>();
  const failures = new Map<ApiMethod, { error: ApiError; remaining: number }>();
  const callLog: ApiCall[] = [];
  let sequence = 100;

  const latencyFor = (method: ApiMethod) => latencyByMethod.get(method) ?? defaultLatency;

  const takeFailure = (method: ApiMethod): ApiError | null => {
    const failure = failures.get(method);
    if (!failure) return null;
    if (Number.isFinite(failure.remaining)) {
      failure.remaining -= 1;
      if (failure.remaining <= 0) failures.delete(method);
    }
    return failure.error;
  };

  const profile = (): Profile => ({
    id: db.user.id,
    displayName: db.user.displayName,
    email: db.user.email,
    emailVerified: db.user.emailVerified,
    avatarUrl: db.user.avatarUrl,
    idVerification: db.user.idVerification,
    memberSince: db.user.memberSince,
  });

  // The catalog reads the claims in the session cookie, not the account record.
  const requireVerifiedEmail = () => {
    if (db.session.role !== "admin" && !db.session.emailVerified) {
      throw new ApiError("FORBIDDEN", "Verify your email address to manage listings.", "EMAIL_NOT_VERIFIED");
    }
  };

  const ownListing = (id: string): Listing => {
    const found = db.listings.find((item) => item.id === id);
    if (!found) throw new ApiError("NOT_FOUND", "Listing not found");
    if (found.ownerId !== db.user.id) throw new ApiError("FORBIDDEN", "Not your listing");
    return found;
  };

  const address = (id: string, version: number): Address => {
    const found = db.addresses.find((item) => item.id === id);
    if (!found) throw new ApiError("NOT_FOUND", "Address not found");
    if (found.version !== version) throw new ApiError("CONFLICT", "This address changed. Reload and try again.", "STALE_VERSION");
    return found;
  };

  const handlers: LendlotApi = {
    async getSession() {
      return db.session;
    },
    async refreshSession() {
      db.session = sessionFor(db.user);
      return db.session;
    },

    async getProfile() {
      return profile();
    },
    async updateProfile(patch) {
      if (patch.displayName !== undefined && patch.displayName.trim() === "") {
        throw new ApiError("INVALID", "Display name is required");
      }
      db.user = { ...db.user, ...patch };
      return profile();
    },
    async uploadAvatar(file, onProgress) {
      if (file.size > MAX_AVATAR_BYTES) throw new ApiError("INVALID", "The photo is larger than 5 MB", "FILE_TOO_LARGE");
      const step = latencyFor("uploadAvatar") / 4;
      for (const percent of [25, 50, 75, 100]) {
        await wait(step);
        onProgress?.(percent);
      }
      sequence += 1;
      return { url: `https://cdn.lendlot.example/avatars/upload-${sequence}.webp` };
    },
    async verifyEmail() {
      db.user = { ...db.user, emailVerified: true };
    },
    async startIdVerification() {
      // The fake approves at once; the real check takes a few minutes.
      db.user = { ...db.user, idVerification: "verified" };
      return profile();
    },

    async searchListings(query) {
      const keyword = query.q?.trim().toLowerCase() ?? "";
      const matches = db.listings.filter((item) => {
        if (!item.listed) return false;
        if (query.category && item.category !== query.category) return false;
        if (query.minPrice !== undefined && item.dailyPrice < query.minPrice) return false;
        if (query.maxPrice !== undefined && item.dailyPrice > query.maxPrice) return false;
        if (keyword && !`${item.title} ${item.description}`.toLowerCase().includes(keyword)) return false;
        return true;
      });
      const page = query.page ?? 1;
      return {
        items: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        total: matches.length,
        page,
        pageSize: PAGE_SIZE,
      };
    },
    async getListing(id) {
      const found = db.listings.find((item) => item.id === id && (item.listed || item.ownerId === db.user.id));
      if (!found) throw new ApiError("NOT_FOUND", "Listing not found");
      return found;
    },
    async listMyListings() {
      return db.listings.filter((item) => item.ownerId === db.user.id);
    },
    async createListing(draft) {
      requireVerifiedEmail();
      if (!draft.title.trim()) throw new ApiError("INVALID", "Title is required");
      if (!(draft.dailyPrice > 0)) throw new ApiError("INVALID", "Daily price must be more than 0");
      sequence += 1;
      const created: Listing = {
        ...draft,
        id: `l-${sequence}`,
        ownerId: db.user.id,
        imageUrl: null,
        listed: true,
        createdAt: new Date().toISOString(),
      };
      db.listings = [...db.listings, created];
      return created;
    },
    async updateListing(id, patch) {
      requireVerifiedEmail();
      const updated = { ...ownListing(id), ...patch };
      db.listings = db.listings.map((item) => (item.id === id ? updated : item));
      return updated;
    },

    async listBookings(role) {
      return db.bookings.filter((item) => (role === "renter" ? item.renterId : item.lenderId) === db.user.id);
    },
    async getBooking(id) {
      const found = db.bookings.find((item) => item.id === id);
      if (!found) throw new ApiError("NOT_FOUND", "Booking not found");
      if (found.renterId !== db.user.id && found.lenderId !== db.user.id) {
        throw new ApiError("FORBIDDEN", "Not a participant", "NOT_A_PARTICIPANT");
      }
      return found;
    },

    async listBankAccounts() {
      return db.bankAccounts;
    },
    async addBankAccount(input) {
      const digits = input.accountNumber.replace(/\D/g, "");
      if (digits.length < 10 || digits.length > 12) throw new ApiError("INVALID", "Account numbers have 10 to 12 digits");
      if (!input.holderName.trim()) throw new ApiError("INVALID", "Account holder is required");
      sequence += 1;
      const account = {
        id: `ba-${sequence}`,
        bankCode: input.bankCode,
        bankName: BANK_NAMES[input.bankCode] ?? input.bankCode,
        holderName: input.holderName.trim(),
        accountNumberLast4: digits.slice(-4),
        isDefault: db.bankAccounts.length === 0,
      };
      db.bankAccounts = [...db.bankAccounts, account];
      return account;
    },
    async removeBankAccount(id) {
      const removed = db.bankAccounts.find((item) => item.id === id);
      if (!removed) throw new ApiError("NOT_FOUND", "Bank account not found");
      const rest = db.bankAccounts.filter((item) => item.id !== id);
      db.bankAccounts = removed.isDefault && rest.length > 0 ? [{ ...rest[0], isDefault: true }, ...rest.slice(1)] : rest;
    },

    async listAddresses() {
      return db.addresses;
    },
    async createAddress(input) {
      sequence += 1;
      const created: Address = { ...input, id: `a-${sequence}`, version: 1, isDefault: input.isDefault || db.addresses.length === 0 };
      db.addresses = [...(created.isDefault ? db.addresses.map((item) => ({ ...item, isDefault: false })) : db.addresses), created];
      return created;
    },
    async updateAddress(id, input, version) {
      const current = address(id, version);
      const updated: Address = { ...current, ...input, version: current.version + 1 };
      db.addresses = db.addresses.map((item) => {
        if (item.id === id) return updated;
        return updated.isDefault && item.isDefault ? { ...item, isDefault: false, version: item.version + 1 } : item;
      });
      return updated;
    },
    async deleteAddress(id, version) {
      address(id, version);
      db.addresses = db.addresses.filter((item) => item.id !== id);
    },

    async trackEvent(event) {
      db.events = [...db.events, event];
    },
  };

  const api = {} as LendlotApi;
  for (const method of Object.keys(handlers) as ApiMethod[]) {
    const handler = handlers[method] as (...args: unknown[]) => Promise<unknown>;
    const instrumented = async (...args: unknown[]) => {
      callLog.push({ method, args });
      // An upload reports progress while it runs, and fails at the end.
      if (method !== "uploadAvatar") {
        await wait(latencyFor(method));
        const failure = takeFailure(method);
        if (failure) throw failure;
        return clone(await handler(...args));
      }
      const result = await handler(...args);
      const failure = takeFailure(method);
      if (failure) throw failure;
      return clone(result);
    };
    (api as unknown as Record<ApiMethod, unknown>)[method] = instrumented;
  }

  const control: FakeApiControl = {
    get db() {
      return db;
    },
    setLatency(ms, method) {
      if (method) latencyByMethod.set(method, ms);
      else defaultLatency = ms;
    },
    failNext(method, error = networkError(), times = 1) {
      failures.set(method, { error, remaining: times });
    },
    failAlways(method, error = networkError()) {
      failures.set(method, { error, remaining: Number.POSITIVE_INFINITY });
    },
    clearFailures(method) {
      if (method) failures.delete(method);
      else failures.clear();
    },
    calls(method) {
      return method ? callLog.filter((call) => call.method === method) : [...callLog];
    },
  };

  return Object.assign(api, { control });
}
