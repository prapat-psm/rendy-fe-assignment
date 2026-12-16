import { useQuery } from "@tanstack/react-query";
import { isAccessDenied, useApi, type Booking, type BookingRole } from "@/api";

export const bookingsKeys = {
  all: ["bookings"] as const,
  list: (role: BookingRole) => ["bookings", "list", role] as const,
  /** Cached as `Booking | null`: `null` means the person may not see it (denied or not found), see `useBooking`. */
  detail: (id: string) => ["bookings", "detail", id] as const,
};

export function useBookings(role: BookingRole) {
  const api = useApi();
  return useQuery({ queryKey: bookingsKeys.list(role), queryFn: () => api.listBookings(role) });
}

/**
 * The booking on `/bookings/:id`. Like the participant check on the server it does not retry.
 *
 * A denial (someone else's booking, or one that does not exist) is an answer, not a failure, so it resolves to
 * `null` instead of throwing. The denial then replaces the cached booking, and a later failed refresh cannot bring
 * back a booking the person no longer has access to. Only real failures (network, server) are errors.
 */
export function useBooking(bookingId: string | undefined) {
  const api = useApi();
  return useQuery<Booking | null>({
    queryKey: bookingsKeys.detail(bookingId ?? ""),
    queryFn: async () => {
      try {
        return await api.getBooking(bookingId ?? "");
      } catch (error) {
        if (isAccessDenied(error)) return null;
        throw error;
      }
    },
    enabled: Boolean(bookingId),
    staleTime: 30_000,
    retry: false,
  });
}
