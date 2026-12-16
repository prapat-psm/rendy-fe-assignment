import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/api";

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
