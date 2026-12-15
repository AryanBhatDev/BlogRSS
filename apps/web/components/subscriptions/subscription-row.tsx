"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { Menu, MenuItem, MenuSeparator } from "@/components/kit/menu";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { ApiError } from "@/lib/api/client";
import { duration, spring } from "@/lib/design/motion";
import { useUnsubscribe, useUpdateSubscription } from "@/lib/queries/subscription-mutations";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { ColourPicker } from "./colour-picker";
import { FeedStatus } from "./feed-status";
import { RenameField } from "./rename-field";

/** The API's own sentence, or ours when it couldn't be reached. */
function errorMessage(error: Error) {
  return error instanceof ApiError
    ? error.message
    : "Couldn't reach BlogRSS. Check your connection and try again.";
}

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
export function SubscriptionRow({ id, onRemoved }: { id: string; onRemoved: () => void }) {
  useRenderCount(`SubscriptionRow:${id}`);
  const live = useRowSubscription(id);
  // Keep showing the last known values while the row animates out.
  const [sub, setSub] = useState(live);
  if (live && live !== sub) setSub(live);

  const [renaming, setRenaming] = useState(false);
  const update = useUpdateSubscription(id);
  // Show a picked colour at once; arrow keys can pick faster than the API answers.
  const color = (update.isPending && update.variables.color) || sub?.color || "";
  const unsubscribe = useUnsubscribe(id);
  const [confirming, setConfirming] = useState(false);
  const titleRef = useRef<HTMLAnchorElement>(null);
  const actionsRef = useRef<HTMLButtonElement>(null);
  // Rename and Unsubscribe move the focus on; the closing menu mustn't take it back.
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
              onClose={(title, byKeyboard) => {
                setRenaming(false);
                if (byKeyboard) actionsRef.current?.focus();
                if (title !== null && title !== sub.title) update.mutate({ title });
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
          <FeedStatus id={id} />
          {update.error && (
            <p role="alert" className="text-danger-ink text-xs">
              {errorMessage(update.error)}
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
              ref={actionsRef}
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
          <MenuSeparator />
          <MenuItem
            destructive
            onSelect={() => {
              keepFocus.current = true;
              unsubscribe.reset();
              setConfirming(true);
            }}
          >
            Unsubscribe
          </MenuItem>
        </Menu>
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`Unsubscribe from ${sub.title}`}
          description="Its posts leave your river. Posts you saved stay in Saved."
          action="Unsubscribe"
          pending={unsubscribe.isPending}
          error={unsubscribe.error && errorMessage(unsubscribe.error)}
          onConfirm={() => unsubscribe.mutate(undefined, { onSuccess: () => setConfirming(false) })}
          onClosed={() => (unsubscribe.isSuccess ? onRemoved() : actionsRef.current?.focus())}
        />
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
