import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi, type NewBankAccount } from "@/api";

const bankAccountsKey = ["bank-accounts"] as const;

export function useBankAccounts() {
  const api = useApi();
  return useQuery({ queryKey: bankAccountsKey, queryFn: () => api.listBankAccounts() });
}

export function useAddBankAccount() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewBankAccount) => api.addBankAccount(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bankAccountsKey }),
  });
}

export function useRemoveBankAccount() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.removeBankAccount(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: bankAccountsKey }),
  });
}
