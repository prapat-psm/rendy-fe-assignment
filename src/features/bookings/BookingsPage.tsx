import { useEffect } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { BookingRole } from "@/api";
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
  // `undefined` while nothing is known (no booking open, still loading, or the first load failed); `null` when the
  // booking is not this person's. A failed refresh keeps the last answer: React Query keeps `data` on a refetch error.
  const data = bookingId ? booking.data : undefined;
  const verifiedRole = data === undefined ? undefined : bookingRoleOf(userId, data ?? undefined);
  const firstLoadFailed = booking.isError && data === undefined && Boolean(bookingId);
  const refreshFailed = booking.isError && data !== undefined;

  // The URL carries the side the person is on, so a shared link opens the right list.
  useEffect(() => {
    if (bookingId && verifiedRole && roleInUrl !== verifiedRole) {
      navigate(`/bookings/${bookingId}?as=${verifiedRole}`, { replace: true });
    }
  }, [bookingId, verifiedRole, roleInUrl, navigate]);

  if (!session.data) return <LoadingOverlay visible label="Loading bookings…" />;
  // Someone else's booking, or one that does not exist: the same page, so the link reveals nothing.
  if (verifiedRole === null) return <NotAvailableState role={roleInUrl ?? "renter"} />;
  // The booking could not be read at all on this visit: say so, and let the person try again.
  if (firstLoadFailed) return <BookingsLoadFailed onRetry={() => void booking.refetch()} />;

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
      <BookingDrawer
        booking={data ?? undefined}
        role={role}
        onClose={() => navigate(`/bookings?as=${role}`)}
        refreshFailed={refreshFailed}
        retrying={refreshFailed && booking.isFetching}
        onRetry={() => void booking.refetch()}
      />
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
