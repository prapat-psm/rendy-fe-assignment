import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeApi } from "@/api";
import { imageFile, renderApp } from "@/test-utils";

const OLD_PHOTO = "https://cdn.lendlot.example/avatars/maya.webp";

afterEach(() => vi.restoreAllMocks());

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

  it("previews the new photo with its progress while it uploads", async () => {
    const api = createFakeApi();
    api.control.setLatency(400, "uploadAvatar");
    const { user } = renderApp({ route: "/account/profile", api });
    await screen.findByRole("img", { name: "Maya Chen" });

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());

    await waitFor(() => expect(screen.getByRole("img", { name: "Maya Chen" })).toHaveAttribute("src", expect.stringMatching(/^blob:/)));
    const progress = screen.getByRole("progressbar", { name: "Upload progress" });
    await waitFor(() => expect(Number(progress.getAttribute("aria-valuenow"))).toBeGreaterThan(0));

    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());
    expect(screen.getByRole("img", { name: "Maya Chen" })).toHaveAttribute("src", api.control.db.user.avatarUrl);
  });

  it.each(["uploadAvatar", "updateProfile"] as const)("brings the old photo back and says so when %s fails", async (method) => {
    const { user, api } = renderApp({ route: "/account/profile" });
    await screen.findByRole("img", { name: "Maya Chen" });
    api.control.failNext(method);

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());

    expect(await screen.findByRole("alert")).toHaveTextContent("Your photo didn't upload");
    expect(screen.getByRole("img", { name: "Maya Chen" })).toHaveAttribute("src", OLD_PHOTO);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(api.control.db.user.avatarUrl).toBe(OLD_PHOTO);
    expect(screen.getByRole("button", { name: "Change photo" })).toBeEnabled();
  });

  it("clears the failure message when the next photo uploads", async () => {
    const { user, api } = renderApp({ route: "/account/profile" });
    await screen.findByRole("img", { name: "Maya Chen" });
    api.control.failNext("uploadAvatar");
    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());
    await screen.findByRole("alert");

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());

    await waitFor(() => expect(api.control.db.user.avatarUrl).toMatch(/upload-\d+\.webp$/));
    await waitFor(() => expect(screen.getByRole("img", { name: "Maya Chen" })).toHaveAttribute("src", api.control.db.user.avatarUrl));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["succeeds", false],
    ["fails", true],
  ])("creates one blob URL per photo and revokes it when the upload %s", async (_label, fail) => {
    const create = vi.spyOn(URL, "createObjectURL");
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const api = createFakeApi();
    api.control.setLatency(200, "uploadAvatar");
    if (fail) api.control.failNext("uploadAvatar");
    const { user } = renderApp({ route: "/account/profile", api });
    await screen.findByRole("img", { name: "Maya Chen" });

    // Progress re-renders the preview several times during the upload; it must not mint a new URL each time.
    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());
    await screen.findByRole("progressbar");
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument());

    expect(create).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith(create.mock.results[0]?.value);
  });

  it("revokes the preview URL when the page closes mid-upload", async () => {
    const create = vi.spyOn(URL, "createObjectURL");
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const api = createFakeApi();
    api.control.setLatency(1000, "uploadAvatar");
    const { user, unmount } = renderApp({ route: "/account/profile", api });
    await screen.findByRole("img", { name: "Maya Chen" });

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    unmount();

    expect(revoke).toHaveBeenCalledWith(create.mock.results[0]?.value);
    // Let the request finish so it cannot leak into the next test. It still saves the photo, and the late
    // finally block must not revoke the URL a second time.
    await waitFor(() => expect(api.control.db.user.avatarUrl).toMatch(/upload-\d+\.webp$/), { timeout: 3000 });
    expect(revoke).toHaveBeenCalledTimes(1);
  });

  it("does not mention a previous photo when the member had none", async () => {
    const api = createFakeApi({ seed: { user: { avatarUrl: null } } });
    api.control.failNext("uploadAvatar");
    const { user } = renderApp({ route: "/account/profile", api });
    await screen.findByRole("img", { name: "Maya Chen" });

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Your photo didn't upload. Please try again.");
    expect(alert).not.toHaveTextContent("previous");
    expect(screen.getByRole("img", { name: "Maya Chen" })).toHaveTextContent("MC");
  });

  it("reports the underlying error so support can tell failures apart", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { user, api } = renderApp({ route: "/account/profile" });
    await screen.findByRole("img", { name: "Maya Chen" });
    api.control.failNext("updateProfile");

    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());

    await screen.findByRole("alert");
    expect(logged).toHaveBeenCalledWith("Avatar upload failed", expect.any(Error));
  });

  it("replaces the upload failure with the validation message when the next file is not an image", async () => {
    const { user, api } = renderApp({ route: "/account/profile" });
    await screen.findByRole("img", { name: "Maya Chen" });
    api.control.failNext("uploadAvatar");
    await user.upload(screen.getByLabelText("Choose a profile photo"), imageFile());
    await screen.findByRole("alert");

    fireEvent.change(screen.getByLabelText("Choose a profile photo"), {
      target: { files: [new File(["%PDF"], "cv.pdf", { type: "application/pdf" })] },
    });

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("Choose a JPEG, PNG or WebP image");
    expect(alerts[0]).not.toHaveTextContent("didn't upload");
  });
});
