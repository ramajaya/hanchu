/** The secret part of a group link, or null when the text doesn't hold one. */
export function tokenFromLink(text: string): string | null {
  return text.match(/\/h\/([\w-]{32})(?![\w-])/)?.[1] ?? null;
}

/** Where the Android back button goes. null means it leaves the app. */
export function parentOf(path: string): string | null {
  const [first, token, page, id] = path.split("/").filter(Boolean);
  if (first === "new" || first === "join") return "/";
  if (first !== "h" || !token) return null;
  if (!page) return "/groups";
  return page === "repeating" && id ? `/h/${token}/repeating` : `/h/${token}`;
}
