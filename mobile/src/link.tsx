import type { AnchorHTMLAttributes } from "react";
import { navigate } from "./navigation";

/** Stand-in for next/link inside the apps. */
export default function Link({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        navigate(href);
      }}
    />
  );
}
