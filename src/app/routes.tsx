import type { RouteObject } from "react-router-dom";
import { ToastProvider } from "@/components/common/Toast";
import { AppShell } from "./layout/AppShell";
import { NotFoundPage } from "./NotFoundPage";
import { HomePage } from "@/features/search/HomePage";
import { ListingDetailPage } from "@/features/listings/ListingDetailPage";
import { MyListingsPage } from "@/features/listings/MyListingsPage";
import { BookingsPage } from "@/features/bookings/BookingsPage";
import { PayoutsPage } from "@/features/payouts/PayoutsPage";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { VerifyEmailPage } from "@/features/profile/VerifyEmailPage";
import { AddressesPage } from "@/features/address/AddressesPage";
import { TrustCenterPage } from "@/features/trust/TrustCenterPage";

export const appRoutes: RouteObject[] = [
  {
    element: (
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    ),
    children: [
      { path: "/", element: <HomePage /> },
      { path: "/listings/:listingId", element: <ListingDetailPage /> },
      { path: "/lend", element: <MyListingsPage /> },
      { path: "/bookings", element: <BookingsPage /> },
      { path: "/bookings/:bookingId", element: <BookingsPage /> },
      { path: "/account/profile", element: <ProfilePage /> },
      { path: "/account/verify-email", element: <VerifyEmailPage /> },
      { path: "/account/payouts", element: <PayoutsPage /> },
      { path: "/account/addresses", element: <AddressesPage /> },
      { path: "/trust", element: <TrustCenterPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
