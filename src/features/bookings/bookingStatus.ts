import type { Booking, BookingRole, BookingStatus } from "@/api";

export const STATUS_LABELS: Record<BookingStatus, string> = {
  requested: "Waiting for approval",
  approved: "Approved, awaiting payment",
  paid: "Paid",
  active: "In progress",
  returned: "Returned",
  cancelled: "Cancelled",
};

export function parseBookingRole(value: string | null): BookingRole | null {
  return value === "renter" || value === "lender" ? value : null;
}

/** The side of a booking a person is on; `null` for anyone who is neither its renter nor its lender. */
export function bookingRoleOf(userId: string, booking: Pick<Booking, "renterId" | "lenderId"> | undefined): BookingRole | null {
  if (!booking || !userId) return null;
  if (booking.renterId === userId) return "renter";
  if (booking.lenderId === userId) return "lender";
  return null;
}
