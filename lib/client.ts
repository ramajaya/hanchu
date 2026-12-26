/** Calls Hanchu's own API and throws an Error with a message that's ready to show. */
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "You seem to be offline. Please check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

const LAST_HOME = "hanchu.lastHome";
const memberKey = (token: string) => `hanchu.member.${token}`;

// Private browsing can block storage. The app still works; it just forgets who you are.
function safely<T>(run: () => T): T | null {
  try {
    return run();
  } catch {
    return null;
  }
}

export const device = {
  lastHome: () => safely(() => localStorage.getItem(LAST_HOME)),
  member: (token: string) => safely(() => localStorage.getItem(memberKey(token))),
  remember(token: string, memberId: string) {
    safely(() => {
      localStorage.setItem(LAST_HOME, token);
      localStorage.setItem(memberKey(token), memberId);
    });
  },
  forget(token: string) {
    safely(() => {
      localStorage.removeItem(memberKey(token));
      if (localStorage.getItem(LAST_HOME) === token) localStorage.removeItem(LAST_HOME);
    });
  },
};

/** Shrinks a photo to a small JPEG in the browser, so it uploads quickly. Returns base64. */
export async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
}
