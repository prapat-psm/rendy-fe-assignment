export type UserId = string;
export type ListingId = string;
export type BookingId = string;

export type CategorySlug = "cameras" | "camping" | "tools" | "music" | "party";

export interface Listing {
  id: ListingId;
  ownerId: UserId;
  title: string;
  description: string;
  category: CategorySlug;
  /** Whole currency units per day. */
  dailyPrice: number;
  city: string;
  imageUrl: string | null;
  /** Hidden listings stay in the lender's list but never show in search. */
  listed: boolean;
  createdAt: string;
}

export interface ListingDraft {
  title: string;
  description: string;
  category: CategorySlug;
  dailyPrice: number;
  city: string;
}

export type ListingPatch = Partial<ListingDraft> & { listed?: boolean };

export interface ListingQuery {
  q?: string;
  category?: CategorySlug;
  minPrice?: number;
  maxPrice?: number;
  /** ISO dates (yyyy-mm-dd). */
  from?: string;
  to?: string;
  page?: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type BookingRole = "renter" | "lender";

export type BookingStatus = "requested" | "approved" | "paid" | "active" | "returned" | "cancelled";

export interface Booking {
  id: BookingId;
  listingId: ListingId;
  listingTitle: string;
  renterId: UserId;
  renterName: string;
  lenderId: UserId;
  lenderName: string;
  startDate: string;
  endDate: string;
  total: number;
  status: BookingStatus;
}

export interface BankAccount {
  id: string;
  bankCode: string;
  bankName: string;
  holderName: string;
  accountNumberLast4: string;
  isDefault: boolean;
}

export interface NewBankAccount {
  bankCode: string;
  holderName: string;
  accountNumber: string;
}

export type IdVerificationState = "unverified" | "pending" | "verified" | "rejected";

export interface Profile {
  id: UserId;
  displayName: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  idVerification: IdVerificationState;
  memberSince: string;
}

export interface ProfilePatch {
  displayName?: string;
  avatarUrl?: string | null;
}

/** What the server reads from the session cookie. It is issued at sign-in and only changes when the session is re-issued. */
export interface SessionClaims {
  uid: UserId;
  email: string;
  emailVerified: boolean;
  role: "member" | "admin";
  issuedAt: string;
}

export type AddressKind = "home" | "work" | "other";

export interface Address {
  id: string;
  kind: AddressKind;
  label: string | null;
  recipientName: string;
  line1: string;
  line2: string | null;
  city: string;
  postalCode: string;
  isDefault: boolean;
  /** Optimistic concurrency: updates must send the version they read. */
  version: number;
}

export type AddressInput = Omit<Address, "id" | "version">;

export interface UploadedFile {
  url: string;
}

export interface AnalyticsEvent {
  name: string;
  props: Record<string, string | number | boolean>;
}
