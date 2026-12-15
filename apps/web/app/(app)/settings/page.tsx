import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Opml } from "@/components/settings/opml";
import { PalettePicker } from "@/components/settings/palette-picker";
import { PreferenceRow } from "@/components/settings/preference-row";
import { getSignedInUser } from "@/lib/api/server";
import { getPreferences } from "@/lib/preferences-server";
import "@/components/reading/article.css";

export const metadata: Metadata = { title: "Settings · BlogRSS" };

export default async function SettingsPage() {
  const [user, preferences] = await Promise.all([getSignedInUser(), getPreferences()]);
  if (!user) redirect("/renew?next=/settings");

  return (
    <div className="flex flex-col gap-10 px-4 py-8 md:px-6 md:py-12">
      {/* The breadcrumb is the visible title, as on every other page. */}
      <h1 className="sr-only">Settings</h1>

      <Section id="appearance" title="Appearance">
        <PalettePicker initial={preferences.palette} />
        <PreferenceRow
          preference="scheme"
          label="Mode"
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          initial={preferences.scheme}
        />
      </Section>

      <Section id="reading" title="Reading">
        <div className="flex flex-col gap-1">
          <PreferenceRow
            preference="size"
            label="Text size"
            options={[
              { value: "sm", label: "Small" },
              { value: "md", label: "Medium" },
              { value: "lg", label: "Large" },
            ]}
            initial={preferences.size}
          />
          {/* A phone is narrower than every choice, so there it would do nothing. */}
          <div className="max-sm:hidden">
            <PreferenceRow
              preference="width"
              label="Line width"
              options={[
                { value: "narrow", label: "Narrow" },
                { value: "default", label: "Medium" },
                { value: "wide", label: "Wide" },
              ]}
              initial={preferences.width}
            />
          </div>
          <PreferenceRow
            preference="font"
            label="Article font"
            options={[
              { value: "sans", label: "Sans" },
              { value: "serif", label: "Serif" },
            ]}
            initial={preferences.font}
          />
          <PreferenceRow
            preference="shortcuts"
            label="Keyboard shortcuts"
            description="J next post, K previous, S save, M mark read or unread"
            options={[
              { value: "on", label: "On" },
              { value: "off", label: "Off" },
            ]}
            initial={preferences.shortcuts}
          />
        </div>
      </Section>
      <ArticlePreview />

      <Section id="opml" title="Import and export">
        <Opml />
      </Section>

      <Section id="account" title="Account">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p dir="auto" className="text-text-1 truncate font-medium">
              {user.name}
            </p>
            <p className="text-text-3 break-words">{user.email}</p>
          </div>
          <div className="shrink-0">
            <SignOutButton />
          </div>
        </div>
      </Section>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="max-w-text mx-auto flex w-full flex-col gap-4">
      <h2 id={id} className="text-title font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * A paragraph in the reader's type, set by the same CSS as the reading view.
 * The frame hugs the line, so it can be wider than the settings column.
 */
function ArticlePreview() {
  return (
    <figure
      aria-label="Preview"
      className="border-line-2 mx-auto -mt-4 w-fit max-w-full rounded-lg border px-4 py-5 md:px-6"
    >
      <div className="reading-column">
        <div className="article">
          <p>
            In 1772, at the age of seventy-two, Mary Delany noticed that a piece of red paper
            matched a fallen geranium petal. She cut the paper into the shape of the flower, and
            over the next ten years she made nearly a thousand more, each one built from hundreds of
            tiny pieces on a black background.
          </p>
        </div>
      </div>
    </figure>
  );
}
