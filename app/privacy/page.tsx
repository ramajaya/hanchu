import type { Metadata } from "next";
import { Contact } from "@/components/contact";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy at Hanchu" };
// The contact address is a setting, so read it on each visit.
export const dynamic = "force-dynamic";

const heading = "pt-4 text-lg font-bold";

export default function PrivacyPage() {
  return (
    <main className="pb-10">
      <PageHeader title="Privacy" back="/" />
      <div className="space-y-3">
        <p className="text-soft">For the Hanchu website and apps. Last updated December 27, 2026.</p>
        <p>
          Hanchu has no accounts, ads or tracking. It keeps what a group needs to split its costs, and nothing is sold
          or used for advertising.
        </p>

        <h2 className={heading}>What Hanchu stores</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Group names, and the names people type for the members</li>
          <li>Expenses, repeating bills and payments between members: titles, amounts, dates, categories and who shared them</li>
          <li>A scrambled form of your internet address when you create a group, used only to limit how many are created each day</li>
        </ul>
        <p>Hanchu only records payments. It never asks for bank or card details and doesn&rsquo;t move money.</p>

        <h2 className={heading}>Who can see it</h2>
        <p>
          Anyone with a group&rsquo;s link can see and change everything in that group, so only share the link with
          people in it.
        </p>
        <p>
          Hanchu runs on Vercel, and its database is hosted by Neon. They process this information to run the service,
          and may keep ordinary technical logs, such as internet addresses.
        </p>
        <p>
          The website can offer an optional quick fill. If you use it, the photo or sentence you submit and your
          group&rsquo;s member names are sent to Anthropic&rsquo;s Claude service to fill in the form. Hanchu
          doesn&rsquo;t keep the photo. The apps don&rsquo;t include quick fill.
        </p>

        <h2 className={heading}>What stays on your device</h2>
        <p>
          Your list of groups and which member you are. The apps also keep a copy of each group you open so you can read
          it offline, and your phone&rsquo;s own backup may include it. Deleting the app, or clearing the website&rsquo;s
          data, removes these from the device but not the group itself.
        </p>

        <h2 className={heading}>Keeping and deleting</h2>
        <p>
          Groups are kept until someone asks for them to be deleted. You can delete expenses and payments yourself. To
          delete a whole group, including its members&rsquo; names, write to <Contact />. Include the group&rsquo;s link
          so we can find it. Deleting it removes it for everyone.
        </p>

        <h2 className={heading}>Questions</h2>
        <p>
          Write to <Contact />.
        </p>
      </div>
    </main>
  );
}
