import { useMemo, useSyncExternalStore } from "react";

/** Stand-in for next/navigation inside the apps. */

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
addEventListener("popstate", changed);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function go(href: string, how: "pushState" | "replaceState") {
  history[how](null, "", href);
  changed();
  scrollTo(0, 0);
}

const router = {
  push: (href: string) => go(href, "pushState"),
  replace: (href: string) => go(href, "replaceState"),
};

export const navigate = router.push;
export const useRouter = () => router;
export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);

/** Every dynamic screen here ends in its own id: /h/[token]/expense/[id]. */
export function useParams<T extends Record<string, string>>(): T {
  const path = usePath();
  return useMemo(() => {
    const [, , token = "", , id = ""] = path.split("/");
    return { token, id } as unknown as T;
  }, [path]);
}
