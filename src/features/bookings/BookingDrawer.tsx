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
  onRetry?: () => void;
}

export function BookingDrawer({ booking, role, onClose, refreshFailed = false, onRetry }: BookingDrawerProps) {
  return (
    <SlideOutDrawer isOpen={Boolean(booking)} title="Booking details" onClose={onClose} lockScroll={false}>
      {booking && refreshFailed ? (
        <div role="status" className="row">
          <p>Couldn't refresh this booking. Showing saved details.</p>
          {onRetry ? (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          ) : null}
        </div>
      ) : null}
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
