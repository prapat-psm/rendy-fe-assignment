import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/common/Button";
import { useUploadAvatar } from "./useUploadAvatar";
import "./AvatarUploadSection.css";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const UPLOAD_FAILED_MESSAGE = "Your photo didn't upload. Please try again.";
const UPLOAD_FAILED_KEPT_MESSAGE = "Your photo didn't upload, so we kept your previous one. Please try again.";

export interface AvatarUploadSectionProps {
  avatarUrl: string | null;
  displayName: string;
}

function validateFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return "Choose a JPEG, PNG or WebP image";
  if (file.size > MAX_AVATAR_BYTES) return "Photos can be up to 5 MB";
  return null;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

export function AvatarUploadSection({ avatarUrl, displayName }: AvatarUploadSectionProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadAvatar();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [uploadFailed, setUploadFailed] = useState(false);

  // One object URL per chosen file, revoked when the preview ends: success, failure or unmount.
  useEffect(() => {
    if (!pendingFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pendingFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [pendingFile]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploadFailed(false);
    const problem = validateFile(file);
    if (problem) {
      setValidationError(problem);
      return;
    }
    setValidationError(null);
    // Show the new photo straight away; the upload catches up.
    setPendingFile(file);
    setProgress(0);
    try {
      await upload.mutateAsync({ file, onProgress: setProgress });
    } catch {
      // Either the upload or saving the profile failed: the old photo is still the saved one.
      setUploadFailed(true);
    } finally {
      setPendingFile(null);
    }
  };

  const shownUrl = (pendingFile && previewUrl) || avatarUrl;

  return (
    <section className="card avatar-section" aria-labelledby={`${inputId}-heading`}>
      <h2 id={`${inputId}-heading`}>Profile photo</h2>
      <div className="avatar-section__body">
        <div className="avatar-section__preview">
          {shownUrl ? (
            <img className="avatar" src={shownUrl} alt={displayName} width={96} height={96} />
          ) : (
            <span className="avatar avatar--initials" role="img" aria-label={displayName}>
              {initialsOf(displayName)}
            </span>
          )}
          {upload.isPending ? (
            <span
              className="avatar-section__progress"
              role="progressbar"
              aria-label="Upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              {progress}%
            </span>
          ) : null}
        </div>
        <div className="stack">
          <Button variant="ghost" onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
            Change photo
          </Button>
          <input
            ref={inputRef}
            id={inputId}
            className="visually-hidden"
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            aria-label="Choose a profile photo"
            disabled={upload.isPending}
            onChange={(event) => void handleFileChange(event)}
          />
          <p className="field__hint">JPEG, PNG or WebP, up to 5 MB.</p>
          {validationError || uploadFailed ? (
            <p className="field__error" role="alert">
              {validationError ?? (avatarUrl ? UPLOAD_FAILED_KEPT_MESSAGE : UPLOAD_FAILED_MESSAGE)}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
