"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { Menu, MenuChoices, MenuItem, MenuSeparator } from "@/components/kit/menu";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { errorMessage } from "@/lib/api/error-message";
import { usedKeyboard } from "@/lib/input-modality";
import { setFolderOpen } from "@/lib/open-folders";
import { useFolders } from "@/lib/queries/folders";
import { useUnsubscribe, useUpdateSubscription } from "@/lib/queries/subscription-mutations";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { feedHref } from "@/lib/views";
import { ColourPicker } from "./colour-picker";
import { FeedStatus } from "./feed-status";
import { MoreIcon } from "./more-icon";
import { RenameField } from "./rename-field";
import { useRowMotion } from "./use-row-motion";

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

interface SubscriptionRowProps {
  id: string;
  /** The folder it's listed under; when it changes, the row glides there. */
  folderId: string | null;
  announce: (message: string) => void;
  onRemoved: () => void;
}

/**
 * One subscription: its colour, its name (renamed in place), and a menu of
 * what can be done to it. When unsubscribed it collapses out of the list.
 */
export function SubscriptionRow({ id, folderId, announce, onRemoved }: SubscriptionRowProps) {
  const rowMotion = useRowMotion();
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

  // A move made with the pointer glides; one made with the keyboard is instant.
  const [place, setPlace] = useState(folderId);
  const [glides, setGlides] = useState(0);
  if (folderId !== place) {
    setPlace(folderId);
    if (!usedKeyboard()) setGlides(glides + 1);
  }
  // The row's element moves with it, which drops the focus: take it back.
  const moved = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the folder changes.
  useLayoutEffect(() => {
    if (moved.current && document.activeElement === document.body) {
      actionsRef.current?.focus({ preventScroll: !usedKeyboard() });
    }
    moved.current = false;
  }, [folderId]);
  if (!sub) return null;

  const move = (to: FolderChoice) => {
    moved.current = true;
    update.mutate(
      { folderId: to.id },
      {
        onSuccess: () => {
          // Show where it went in the sidebar, as adding a blog to a folder does.
          if (to.id) setFolderOpen(to.id, true);
          announce(
            to.id ? `Moved ${sub.title} to ${to.name}` : `Moved ${sub.title} out of its folder`,
          );
        },
      },
    );
  };

  return (
    <motion.li {...rowMotion} layoutDependency={glides} className="sub-row">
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
                href={feedHref(sub.feedId)}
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
          <RowMenu
            folderId={folderId}
            customTitle={sub.customTitle}
            feedName={sub.feedName}
            onRename={() => {
              keepFocus.current = true;
              setRenaming(true);
            }}
            onReset={() => update.mutate({ title: "" })}
            onMove={move}
            onUnsubscribe={() => {
              keepFocus.current = true;
              unsubscribe.reset();
              setConfirming(true);
            }}
          />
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

interface FolderChoice {
  /** null is the top level. */
  id: string | null;
  name: string;
}

interface RowMenuProps {
  folderId: string | null;
  customTitle: string;
  feedName: string;
  onRename: () => void;
  onReset: () => void;
  onMove: (to: FolderChoice) => void;
  onUnsubscribe: () => void;
}

/** The menu's items, which make way for the folders when moving the blog. Starts over each time it opens. */
function RowMenu(props: RowMenuProps) {
  const [moving, setMoving] = useState(false);
  const folders = useFolders((folders) => folders) ?? [];
  if (moving) {
    const choices: FolderChoice[] = [...folders, { id: null, name: "No folder" }];
    return (
      <MenuChoices
        label="Move to folder"
        value={props.folderId ?? ""}
        choices={choices.map(({ id, name }) => ({ value: id ?? "", label: name }))}
        onChoose={(value) => {
          const to = choices.find(({ id }) => (id ?? "") === value);
          if (to && to.id !== props.folderId) props.onMove(to);
        }}
      />
    );
  }
  return (
    <>
      <MenuItem onSelect={props.onRename}>Rename</MenuItem>
      {props.customTitle !== "" && (
        <MenuItem onSelect={props.onReset}>Reset name to {props.feedName}</MenuItem>
      )}
      {folders.length > 0 && (
        <MenuItem
          onSelect={(event) => {
            event.preventDefault();
            setMoving(true);
          }}
        >
          Move to folder
        </MenuItem>
      )}
      <MenuSeparator />
      <MenuItem destructive onSelect={props.onUnsubscribe}>
        Unsubscribe
      </MenuItem>
    </>
  );
}
