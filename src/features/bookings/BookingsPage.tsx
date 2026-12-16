import { useEffect } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { isAccessDenied, type BookingRole } from "@/api";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingOverlay } from "@/components/common/LoadingOverlay";
import { useSession } from "@/features/profile/useProfile";
import { BookingDrawer } from "./BookingDrawer";
import { BookingList } from "./BookingList";
import { bookingRoleOf, parseBookingRole } from "./bookingStatus";
import { useBooking } from "./hooks";

/**
 * `/bookings` and `/bookings/:bookingId`: the bookings list, as the renter or the lender (`?as=`), with the
 * booking of `/bookings/:bookingId` open in a drawer. The list stays mounted while a booking opens and closes.
 */
export function BookingsPage() {
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const roleInUrl = parseBookingRole(searchParams.get("as"));
  const session = useSession();
  const booking = useBooking(bookingId);
  const userId = session.data?.uid ?? "";
  const denied = booking.isError && isAccessDenied(booking.error);
  const verifiedRole = !bookingId || booking.isLoading || (booking.isError && !denied)
    ? undefined
    : denied ? null : bookingRoleOf(userId, booking.data);

  // The URL carries the side the person is on, so a shared link opens the right list.
  useEffect(() => {
    if (bookingId && verifiedRole && roleInUrl !== verifiedRole) {
      navigate(`/bookings/${bookingId}?as=${verifiedRole}`, { replace: true });
    }
  }, [bookingId, verifiedRole, roleInUrl, navigate]);

  if (!session.data) return <LoadingOverlay visible label="Loading bookings…" />;
  // Someone else's booking, or one that does not exist: the same page, so the link reveals nothing.
  if (verifiedRole === null) return <NotAvailableState role={roleInUrl ?? "renter"} />;
  // The booking could not be read at all on this visit (not a denial): say so, and let the person try again.
  // A failed refresh keeps the last good data (React Query keeps `data` on a refetch error), so it keeps the page.
  if (bookingId && booking.isError && !denied && !booking.data) return <BookingsLoadFailed onRetry={() => void booking.refetch()} />;

  const role: BookingRole = verifiedRole ?? roleInUrl ?? "renter";
  return (
    <div className="page">
      <div className="page__header">
        <h1>Bookings</h1>
        <nav className="row" aria-label="Booking side">
          <Link to="/bookings?as=renter" aria-current={role === "renter" ? "page" : undefined}>
            Renting
          </Link>
          <Link to="/bookings?as=lender" aria-current={role === "lender" ? "page" : undefined}>
            Lending
          </Link>
        </nav>
      </div>
      <BookingList role={role} focusBookingId={bookingId} />
      <BookingDrawer booking={bookingId ? booking.data : undefined} role={role} onClose={() => navigate(`/bookings?as=${role}`)} />
    </div>
  );
}

function NotAvailableState({ role }: { role: BookingRole }) {
  return (
    <div className="page">
      <EmptyState
        title="This page isn't available"
        headingLevel={1}
        description="The booking may have been removed, or it belongs to someone else."
        action={<Link to={`/bookings?as=${role}`}>Go to your bookings</Link>}
      />
    </div>
  );
}

function BookingsLoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="page">
      <EmptyState
        title="Couldn't load bookings"
        headingLevel={1}
        announce
        action={
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        }
      />
    </div>
  );
}
