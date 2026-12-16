import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useApi, type LendlotApi, type SessionClaims } from "@/api";

export const profileQueryKey = ["profile"] as const;
export const sessionQueryKey = ["session"] as const;

export function useProfile() {
  const api = useApi();
  return useQuery({ queryKey: profileQueryKey, queryFn: () => api.getProfile(), staleTime: 60_000 });
}

export function useSession() {
  const api = useApi();
  return useQuery({ queryKey: sessionQueryKey, queryFn: () => api.getSession(), staleTime: Infinity });
}

/**
 * Re-issues the session from the account as it is now, and keeps the cached claims in step. Call it after
 * anything that changes a claim (today: email verification): the server reads the session, not the account
 * record, and the session is otherwise only issued at sign-in.
 */
export async function refreshSessionClaims(api: LendlotApi, queryClient: QueryClient): Promise<SessionClaims> {
  const claims = await api.refreshSession();
  queryClient.setQueryData(sessionQueryKey, claims);
  return claims;
}
