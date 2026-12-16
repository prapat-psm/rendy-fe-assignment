import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/api";
import { profileQueryKey } from "../useProfile";

export interface AvatarUploadInput {
  file: Blob;
  onProgress?: (percent: number) => void;
}

/** Uploads the photo, then points the profile at it. */
export function useUploadAvatar() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, onProgress }: AvatarUploadInput) => {
      const uploaded = await api.uploadAvatar(file, onProgress);
      return api.updateProfile({ avatarUrl: uploaded.url });
    },
    onSuccess: (profile) => queryClient.setQueryData(profileQueryKey, profile),
  });
}
