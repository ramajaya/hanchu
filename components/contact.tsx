import { supportEmail } from "@/lib/contact";

export function Contact() {
  const email = supportEmail();
  if (!email) return <>the developer contact shown on Hanchu&rsquo;s App Store or Google Play page</>;
  return (
    <a href={`mailto:${email}`} className="font-semibold text-brand underline">
      {email}
    </a>
  );
}
