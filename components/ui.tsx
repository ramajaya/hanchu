"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

const mainStyle =
  "flex min-h-13 w-full items-center justify-center rounded-2xl bg-brand px-5 text-lg font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60";

export function MainButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={mainStyle} />;
}

export function MainLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={mainStyle}>
      {children}
    </Link>
  );
}

export function QuietButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`flex min-h-11 items-center justify-center rounded-xl px-3 font-semibold text-brand hover:bg-wash disabled:opacity-60 ${className}`}
    />
  );
}

/** Keeps the one main action within thumb reach. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-5 mt-8 bg-white/95 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

export const inputStyle = (flagged = false) =>
  `min-h-12 w-full rounded-xl border px-3.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 ${
    flagged ? "border-owe bg-flag" : "border-[#8d8499] bg-white"
  }`;

export function Field({
  label,
  flagged,
  hint = "Please check this",
  ...props
}: { label: string; flagged?: boolean; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      <input {...props} className={inputStyle(flagged)} />
      {flagged && <Flag>{hint}</Flag>}
    </label>
  );
}

export function Flag({ children }: { children: ReactNode }) {
  return <span className="mt-1 block text-sm font-medium text-owe">{children}</span>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-[#fdecec] px-4 py-3 font-medium text-[#9b1c1c]">
      {children}
    </p>
  );
}

export function PageHeader({ title, back }: { title: string; back: string }) {
  return (
    <header className="flex items-center gap-1 pt-3 pb-4">
      <Link
        href={back}
        aria-label="Back"
        className="-ml-3 flex size-11 items-center justify-center rounded-xl hover:bg-wash"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </Link>
      <h1 className="text-xl font-bold">{title}</h1>
    </header>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 text-xl font-bold">
      {/* "Hanchu" means both "share" and "roof tile" in Kannada, hence the tile. */}
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden>
        <rect width="64" height="64" rx="15" fill="#5b2a86" />
        <path d="M12 42c0-13 8-22 20-22s20 9 20 22h-9c0-8-4-13-11-13s-11 5-11 13z" fill="#fff" />
        <path d="M32 20v9" stroke="#5b2a86" strokeWidth="4" />
      </svg>
      Hanchu
    </span>
  );
}
