import type { Booking, BookingRole } from "@/api";
import { SlideOutDrawer } from "@/components/common/SlideOutDrawer";
import { formatDateRange, formatMoney, nightsBetween } from "@/lib/format";
import { STATUS_LABELS } from "./bookingStatus";

interface BookingDrawerProps {
  booking: Booking | undefined;
  role: BookingRole;
  onClose: () => void;
  /** The last refresh failed: the details shown are the last ones that loaded. */
  refreshFailed?: boolean;
  /** A retry of the failed refresh is in flight. */
  retrying?: boolean;
  onRetry?: () => void;
}

export function BookingDrawer({ booking, role, onClose, refreshFailed = false, retrying = false, onRetry }: BookingDrawerProps) {
  const showRefreshNotice = Boolean(booking) && refreshFailed;
  return (
    <SlideOutDrawer isOpen={Boolean(booking)} title="Booking details" onClose={onClose} lockScroll={false}>
      {/* The live region stays mounted while the drawer is open: screen readers announce a change to its text,
          and often miss a region that appears with its text already in it. The button stays outside it. */}
      <div className="row">
        <p role="status" className="booking-refresh-status">
          {showRefreshNotice ? (retrying ? "Refreshing…" : "Couldn't refresh this booking. Showing saved details.") : null}
        </p>
        {showRefreshNotice && onRetry ? (
          <button type="button" onClick={onRetry} disabled={retrying}>
            Try again
          </button>
        ) : null}
      </div>
      {booking ? (
        <dl className="booking-details">
          <dt>Item</dt>
          <dd>{booking.listingTitle}</dd>
          <dt>{role === "renter" ? "Lender" : "Renter"}</dt>
          <dd>{role === "renter" ? booking.lenderName : booking.renterName}</dd>
          <dt>Dates</dt>
          <dd>
            {formatDateRange(booking.startDate, booking.endDate)} ({nightsBetween(booking.startDate, booking.endDate)} days)
          </dd>
          <dt>Total</dt>
          <dd>{formatMoney(booking.total)}</dd>
          <dt>Status</dt>
          <dd>{STATUS_LABELS[booking.status]}</dd>
        </dl>
      ) : null}
    </SlideOutDrawer>
  );
}
