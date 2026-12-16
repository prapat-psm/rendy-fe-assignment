import type {
  Address,
  AnalyticsEvent,
  BankAccount,
  Booking,
  IdVerificationState,
  Listing,
  SessionClaims,
} from "../types";

export interface FakeUser {
  id: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  idVerification: IdVerificationState;
  avatarUrl: string | null;
  role: "member" | "admin";
  memberSince: string;
}

export interface FakeDb {
  /** The signed-in account. */
  user: FakeUser;
  /** The claims in the session cookie, issued at sign-in. */
  session: SessionClaims;
  listings: Listing[];
  bookings: Booking[];
  bankAccounts: BankAccount[];
  addresses: Address[];
  events: AnalyticsEvent[];
}

export interface SeedOverrides {
  user?: Partial<FakeUser>;
  listings?: Listing[];
  bookings?: Booking[];
  bankAccounts?: BankAccount[];
  addresses?: Address[];
}

export const SIGNED_IN_USER_ID = "u-maya";

const listing = (partial: Omit<Listing, "imageUrl" | "listed" | "createdAt"> & Partial<Listing>): Listing => ({
  imageUrl: null,
  listed: true,
  createdAt: "2026-09-01T09:00:00.000Z",
  ...partial,
});

export const seedListings = (): Listing[] => [
  listing({ id: "l-tent", ownerId: "u-omar", title: "Lakeside 4-person tent", description: "Waterproof, sets up in ten minutes.", category: "camping", dailyPrice: 18, city: "Riverton" }),
  listing({ id: "l-camera", ownerId: "u-omar", title: "Mirrorless camera kit", description: "Body, 24-70 lens, two batteries.", category: "cameras", dailyPrice: 45, city: "Riverton" }),
  listing({ id: "l-lens", ownerId: "u-ines", title: "Portrait lens 85mm", description: "Fast prime for portraits.", category: "cameras", dailyPrice: 22, city: "Northgate" }),
  listing({ id: "l-drill", ownerId: SIGNED_IN_USER_ID, title: "Cordless drill", description: "Two batteries and a bit set.", category: "tools", dailyPrice: 9, city: "Riverton" }),
  listing({ id: "l-projector", ownerId: SIGNED_IN_USER_ID, title: "Outdoor projector", description: "Bright enough for garden movie nights.", category: "party", dailyPrice: 30, city: "Riverton", listed: false }),
  listing({ id: "l-keyboard", ownerId: "u-ines", title: "Stage keyboard 88 keys", description: "Weighted keys, stand included.", category: "music", dailyPrice: 35, city: "Northgate" }),
  listing({ id: "l-stove", ownerId: "u-ines", title: "Two-burner camp stove", description: "Runs on standard canisters.", category: "camping", dailyPrice: 7, city: "Northgate" }),
  listing({ id: "l-saw", ownerId: "u-omar", title: "Circular saw", description: "With guide rail.", category: "tools", dailyPrice: 14, city: "Riverton" }),
];

export const seedBookings = (): Booking[] => [
  { id: "b1", listingId: "l-tent", listingTitle: "Lakeside 4-person tent", renterId: SIGNED_IN_USER_ID, renterName: "Maya Chen", lenderId: "u-omar", lenderName: "Omar Haddad", startDate: "2026-12-18", endDate: "2026-12-21", total: 54, status: "approved" },
  { id: "b2", listingId: "l-camera", listingTitle: "Mirrorless camera kit", renterId: SIGNED_IN_USER_ID, renterName: "Maya Chen", lenderId: "u-omar", lenderName: "Omar Haddad", startDate: "2026-10-02", endDate: "2026-10-04", total: 90, status: "returned" },
  { id: "b3", listingId: "l-drill", listingTitle: "Cordless drill", renterId: "u-omar", renterName: "Omar Haddad", lenderId: SIGNED_IN_USER_ID, lenderName: "Maya Chen", startDate: "2026-12-12", endDate: "2026-12-13", total: 9, status: "requested" },
  { id: "b9", listingId: "l-keyboard", listingTitle: "Stage keyboard 88 keys", renterId: "u-omar", renterName: "Omar Haddad", lenderId: "u-ines", lenderName: "Ines Duarte", startDate: "2026-12-01", endDate: "2026-12-03", total: 70, status: "paid" },
];

export const seedBankAccounts = (): BankAccount[] => [
  { id: "ba-1", bankCode: "NCB", bankName: "Northern Commerce Bank", holderName: "Maya Chen", accountNumberLast4: "4821", isDefault: true },
];

export const seedAddresses = (): Address[] => [
  { id: "a-home", kind: "home", label: null, recipientName: "Maya Chen", line1: "12 Willow Lane", line2: null, city: "Riverton", postalCode: "40112", isDefault: true, version: 3 },
  { id: "a-work", kind: "work", label: "Studio", recipientName: "Maya Chen", line1: "88 Foundry Street", line2: "Unit 4", city: "Riverton", postalCode: "40120", isDefault: false, version: 1 },
];

export const sessionFor = (user: FakeUser): SessionClaims => ({
  uid: user.id,
  email: user.email,
  emailVerified: user.emailVerified,
  role: user.role,
  issuedAt: new Date().toISOString(),
});

export function createSeed(overrides: SeedOverrides = {}): FakeDb {
  const user: FakeUser = {
    id: SIGNED_IN_USER_ID,
    displayName: "Maya Chen",
    email: "maya@example.com",
    emailVerified: true,
    idVerification: "verified",
    avatarUrl: "https://cdn.lendlot.example/avatars/maya.webp",
    role: "member",
    memberSince: "2025-04-11",
    ...overrides.user,
  };
  return {
    user,
    session: sessionFor(user),
    listings: overrides.listings ?? seedListings(),
    bookings: overrides.bookings ?? seedBookings(),
    bankAccounts: overrides.bankAccounts ?? seedBankAccounts(),
    addresses: overrides.addresses ?? seedAddresses(),
    events: [],
  };
}
