import { useQuery } from "@tanstack/react-query";
import { useApi, type BookingRole } from "@/api";

export const bookingsKeys = {
  all: ["bookings"] as const,
  list: (role: BookingRole) => ["bookings", "list", role] as const,
  detail: (id: string) => ["bookings", "detail", id] as const,
};

export function useBookings(role: BookingRole) {
  const api = useApi();
  return useQuery({ queryKey: bookingsKeys.list(role), queryFn: () => api.listBookings(role) });
}

/**
 * The booking on `/bookings/:id`. Like the participant check on the server it does not retry: a denial is an
 * answer, and a failure is shown with a retry.
 */
export function useBooking(bookingId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: bookingsKeys.detail(bookingId ?? ""),
    queryFn: () => api.getBooking(bookingId ?? ""),
    enabled: Boolean(bookingId),
    staleTime: 30_000,
    retry: false,
  });
}
