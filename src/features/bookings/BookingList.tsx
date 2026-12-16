import { Link } from "react-router-dom";
import type { BookingRole } from "@/api";
import { EmptyState } from "@/components/common/EmptyState";
import { formatDateRange, formatMoney } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useBookings } from "./hooks";
import { STATUS_LABELS } from "./bookingStatus";

export function BookingList({ role, focusBookingId }: { role: BookingRole; focusBookingId?: string }) {
  const bookings = useBookings(role);

  if (bookings.isPending) return <p className="muted">Loading your bookings…</p>;
  if (bookings.isError && !bookings.data) {
    return (
      <EmptyState
        title="Your bookings didn't load"
        announce
        action={<button type="button" onClick={() => void bookings.refetch()}>Try again</button>}
      />
    );
  }
  if (bookings.data.length === 0) {
    return <EmptyState title={role === "renter" ? "You haven't rented anything yet" : "Nobody has booked your listings yet"} />;
  }

  return (
    <ul className="booking-list stack" aria-label={role === "renter" ? "Things you rent" : "Things you lend"}>
      {bookings.data.map((booking) => (
        <li key={booking.id} className={cn("card booking-list__item", booking.id === focusBookingId && "booking-list__item--open")}>
          <Link to={`/bookings/${booking.id}?as=${role}`} className="booking-list__link">
            {booking.listingTitle}
          </Link>
          <p className="muted">
            {formatDateRange(booking.startDate, booking.endDate)} · {formatMoney(booking.total)}
          </p>
          <span className="status-pill">{STATUS_LABELS[booking.status]}</span>
        </li>
      ))}
    </ul>
  );
}
