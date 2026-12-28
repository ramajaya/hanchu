import { platform } from "@/lib/platform";

export function PrivacyLink() {
  return (
    <a
      href={`${platform.origin}/privacy`}
      target={platform.isApp ? "_blank" : undefined}
      className="flex min-h-11 items-center justify-center text-sm font-semibold text-brand"
    >
      Privacy
    </a>
  );
}
