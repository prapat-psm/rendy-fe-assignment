/** The transport-level outcome, like an HTTP status family. */
export type ApiErrorStatus =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID"
  | "NETWORK"
  | "INTERNAL";

/** The server's reason, when it gives one. */
export type ApiErrorCode =
  | "EMAIL_NOT_VERIFIED"
  | "NOT_A_PARTICIPANT"
  | "STALE_VERSION"
  | "FILE_TOO_LARGE"
  | "UPLOAD_FAILED";

export class ApiError extends Error {
  readonly status: ApiErrorStatus;
  readonly code: ApiErrorCode | undefined;

  constructor(status: ApiErrorStatus, message?: string, code?: ApiErrorCode) {
    super(message ?? status);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** A denial is an answer, not a failure: someone else's record, or one that does not exist. */
export function isAccessDenied(error: unknown): boolean {
  return isApiError(error) && (error.status === "FORBIDDEN" || error.status === "NOT_FOUND");
}

export const networkError = () => new ApiError("NETWORK", "Network request failed");
