import type {
  Address,
  AddressInput,
  AnalyticsEvent,
  BankAccount,
  Booking,
  BookingId,
  BookingRole,
  Listing,
  ListingDraft,
  ListingId,
  ListingPatch,
  ListingQuery,
  NewBankAccount,
  Page,
  Profile,
  ProfilePatch,
  SessionClaims,
  UploadedFile,
} from "./types";

/**
 * Everything the web app asks the backend. Every method rejects with an `ApiError` (see ./errors).
 * The only implementation in this repo is the in-memory fake in ./fake.
 */
export interface LendlotApi {
  getSession(): Promise<SessionClaims>;
  /** Re-issues the session cookie from the current account state. */
  refreshSession(): Promise<SessionClaims>;

  getProfile(): Promise<Profile>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  uploadAvatar(file: Blob, onProgress?: (percent: number) => void): Promise<UploadedFile>;
  verifyEmail(): Promise<void>;
  startIdVerification(): Promise<Profile>;

  searchListings(query: ListingQuery): Promise<Page<Listing>>;
  getListing(id: ListingId): Promise<Listing>;
  listMyListings(): Promise<Listing[]>;
  createListing(draft: ListingDraft): Promise<Listing>;
  updateListing(id: ListingId, patch: ListingPatch): Promise<Listing>;

  listBookings(role: BookingRole): Promise<Booking[]>;
  getBooking(id: BookingId): Promise<Booking>;

  listBankAccounts(): Promise<BankAccount[]>;
  addBankAccount(input: NewBankAccount): Promise<BankAccount>;
  removeBankAccount(id: string): Promise<void>;

  listAddresses(): Promise<Address[]>;
  createAddress(input: AddressInput): Promise<Address>;
  updateAddress(id: string, input: AddressInput, version: number): Promise<Address>;
  deleteAddress(id: string, version: number): Promise<void>;

  trackEvent(event: AnalyticsEvent): Promise<void>;
}

export type ApiMethod = keyof LendlotApi;
