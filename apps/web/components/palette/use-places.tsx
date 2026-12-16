"use client";

import type { ReactNode } from "react";
import { FeedDot } from "@/components/feed/feed-dot";
import { SettingsIcon } from "@/components/shell/settings-icon";
import {
  AllIcon,
  FolderIcon,
  SavedIcon,
  SubscriptionsIcon,
  UnreadIcon,
} from "@/components/shell/view-icons";
import { match, type Ranges } from "@/lib/palette/match";
import { useFolders } from "@/lib/queries/folders";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { feedHref, folderHref } from "@/lib/views";

/** Somewhere the palette can go. */
export interface Place {
  name: string;
  href: string;
  icon: ReactNode;
}

export interface FoundPlace extends Place {
  ranges: Ranges;
}

export interface PlaceGroup {
  heading: string;
  places: FoundPlace[];
}

const VIEWS: Place[] = [
  { name: "All", href: "/", icon: <AllIcon /> },
  { name: "Unread", href: "/unread", icon: <UnreadIcon /> },
  { name: "Saved", href: "/saved", icon: <SavedIcon /> },
  { name: "Subscriptions", href: "/subscriptions", icon: <SubscriptionsIcon /> },
  { name: "Settings", href: "/settings", icon: <SettingsIcon /> },
];

/**
 * The views, folders and feeds whose name matches, best first: both inside
 * each group and between groups, so the first one is always the best match.
 */
export function usePlaces(query: string): PlaceGroup[] {
  const folders =
    useFolders((all) => all.map(({ id, name }) => ({ name, href: folderHref(id) }))) ?? [];
  const feeds =
    useSubscriptions((subs) =>
      subs.map(({ title, color, feed }) => ({ name: title, href: feedHref(feed.id), color })),
    ) ?? [];

  return [
    { heading: "Views", places: VIEWS },
    { heading: "Folders", places: folders.map((f) => ({ ...f, icon: <FolderIcon /> })) },
    {
      heading: "Feeds",
      places: feeds.map(({ color, ...feed }) => ({ ...feed, icon: <FeedDot color={color} /> })),
    },
  ]
    .map(({ heading, places }) => {
      const found = places
        .flatMap((place) => {
          const result = match(place.name, query);
          return result ? [{ ...place, ...result }] : [];
        })
        .sort((a, b) => b.score - a.score);
      return { heading, places: found };
    })
    .filter(({ places }) => places.length > 0)
    .sort((a, b) => (b.places[0]?.score ?? 0) - (a.places[0]?.score ?? 0));
}
