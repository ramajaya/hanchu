import { platform } from "./platform";
import type { GroupKind, HomeState } from "./types";

/** Calls Hanchu's own API and throws an Error with a message that's ready to show. */
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${platform.origin}${path}`, {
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

// One "member" entry per group is what puts a group on this device's list.
const MEMBER = "hanchu.member.";
const memberKey = (token: string) => `${MEMBER}${token}`;
const groupKey = (token: string) => `hanchu.group.${token}`;
const stateKey = (token: string) => `hanchu.state.${token}`;

export type SavedGroup = { token: string; name: string; kind: GroupKind; openedAt: number };

// Private browsing can block storage. The app still works; it just forgets who you are.
function safely<T>(run: () => T): T | null {
  try {
    return run();
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  safely(() => localStorage.setItem(key, value));
  platform.persist(key, value);
}

function drop(key: string) {
  safely(() => localStorage.removeItem(key));
  platform.persist(key, null);
}

export const device = {
  /** Every group opened on this device, most recent first. */
  groups(): SavedGroup[] {
    const tokens =
      safely(() => Object.keys(localStorage).filter((k) => k.startsWith(MEMBER)).map((k) => k.slice(MEMBER.length))) ?? [];
    return tokens
      .map((token) => {
        const saved = safely(() => JSON.parse(localStorage.getItem(groupKey(token)) ?? "{}")) ?? {};
        return { token, name: "Your group", kind: "home" as const, openedAt: 0, ...saved };
      })
      .sort((a, b) => b.openedAt - a.openedAt);
  },
  /** Keeps the name, so the list still reads well offline. */
  opened(token: string, name: string, kind: GroupKind) {
    save(groupKey(token), JSON.stringify({ name, kind, openedAt: Date.now() }));
  },
  member: (token: string) => safely(() => localStorage.getItem(memberKey(token))),
  remember(token: string, memberId: string) {
    save(memberKey(token), memberId);
  },
  forget(token: string) {
    [memberKey, groupKey, stateKey].forEach((key) => drop(key(token)));
  },
  /** The apps keep the last version of each group, so it can be read offline. */
  saveState(token: string, state: HomeState) {
    if (platform.isApp) save(stateKey(token), JSON.stringify(state));
  },
  savedState(token: string): HomeState | null {
    return platform.isApp ? safely(() => JSON.parse(localStorage.getItem(stateKey(token)) ?? "null")) : null;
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
