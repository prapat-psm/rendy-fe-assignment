import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { imageFile, renderApp } from "@/test-utils";

describe("AvatarUploadSection", () => {
  it("shows the uploaded photo once it is saved", async () => {
    const { user, api } = renderApp({ route: "/account/profile" });
    const photo = await screen.findByRole("img", { name: "Maya Chen" });
    expect(photo).toHaveAttribute("src", "https://cdn.lendlot.example/avatars/maya.webp");

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());

    await waitFor(() => expect(api.control.db.user.avatarUrl).toMatch(/upload-\d+\.webp$/));
    await waitFor(() => expect(screen.getByRole("img", { name: "Maya Chen" })).toHaveAttribute("src", api.control.db.user.avatarUrl));
  });

  it("refuses files that are not images", async () => {
    const { api } = renderApp({ route: "/account/profile" });
    const input = await screen.findByLabelText("Choose a profile photo");
    // The file picker filters by `accept`, but a drag and drop or "All files" does not.
    fireEvent.change(input, { target: { files: [new File(["%PDF"], "cv.pdf", { type: "application/pdf" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP image");
    expect(api.control.calls("uploadAvatar")).toHaveLength(0);
  });
});
