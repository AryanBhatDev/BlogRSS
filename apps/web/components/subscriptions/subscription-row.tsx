"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Menu, MenuItem } from "@/components/kit/menu";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { duration, spring } from "@/lib/design/motion";
import { useUpdateSubscription } from "@/lib/queries/subscription-mutations";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { ColourPicker } from "./colour-picker";
import { RenameField } from "./rename-field";

/** The parts of a subscription a row shows. */
function useRowSubscription(id: string) {
  return useSubscriptions((subs) => {
    const s = subs.find((s) => s.id === id);
    return (
      s && {
        title: s.title,
        customTitle: s.customTitle,
        feedName: s.feed.name,
        color: s.color,
        feedId: s.feed.id,
      }
    );
  });
}

/**
 * One subscription: its colour, its name (renamed in place), and a menu of
 * what can be done to it. When unsubscribed it collapses out of the list.
 */
export function SubscriptionRow({ id }: { id: string }) {
  useRenderCount(`SubscriptionRow:${id}`);
  const live = useRowSubscription(id);
  // Keep showing the last known values while the row animates out.
  const [sub, setSub] = useState(live);
  if (live && live !== sub) setSub(live);

  const [renaming, setRenaming] = useState(false);
  const update = useUpdateSubscription(id);
  // Show a picked colour at once; arrow keys can pick faster than the API answers.
  const color = (update.isPending && update.variables.color) || sub?.color || "";
  const titleRef = useRef<HTMLAnchorElement>(null);
  // Choosing Rename moves focus into the field; the closing menu mustn't take it back.
  const keepFocus = useRef(false);
  if (!sub) return null;

  return (
    <motion.li
      className="sub-row"
      exit={{ height: 0, opacity: 0 }}
      transition={{ ...spring.layout, opacity: { duration: duration.exit } }}
    >
      <div className="sub-row-inner">
        <ColourPicker
          title={sub.title}
          color={color}
          onPick={(color) => update.mutate({ color })}
        />
        <div className="min-w-0 flex-1">
          {renaming ? (
            <RenameField
              initial={sub.title}
              onCancel={() => setRenaming(false)}
              onSave={(title) => {
                setRenaming(false);
                if (title !== sub.title) update.mutate({ title });
              }}
            />
          ) : (
            <Tooltip label={sub.title} when={() => isTruncated(titleRef.current)}>
              <Link
                ref={titleRef}
                href={`/feeds/${sub.feedId}`}
                dir="auto"
                className="sub-title truncate"
              >
                {sub.title}
              </Link>
            </Tooltip>
          )}
          {update.error && (
            <p role="alert" className="text-danger-ink text-xs">
              {update.error.message}
            </p>
          )}
        </div>
        <Menu
          onCloseAutoFocus={(event) => {
            if (keepFocus.current) event.preventDefault();
            keepFocus.current = false;
          }}
          trigger={
            <button
              type="button"
              className="sub-icon-button"
              aria-label={`Actions for ${sub.title}`}
            >
              <MoreIcon />
            </button>
          }
        >
          <MenuItem
            onSelect={() => {
              keepFocus.current = true;
              setRenaming(true);
            }}
          >
            Rename
          </MenuItem>
          {sub.customTitle !== "" && (
            <MenuItem onSelect={() => update.mutate({ title: "" })}>
              Reset name to {sub.feedName}
            </MenuItem>
          )}
        </Menu>
      </div>
    </motion.li>
  );
}

/** Three dots: more actions. */
function MoreIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="currentColor">
      <circle cx="3.5" cy="8" r="1.25" />
      <circle cx="8" cy="8" r="1.25" />
      <circle cx="12.5" cy="8" r="1.25" />
    </svg>
  );
}
