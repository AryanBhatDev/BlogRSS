"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ConfirmDialog } from "@/components/kit/confirm-dialog";
import { Menu, MenuItem, MenuSeparator } from "@/components/kit/menu";
import { isTruncated, Tooltip } from "@/components/kit/tooltip";
import { errorMessage } from "@/lib/api/error-message";
import { useDeleteFolder, useRenameFolder } from "@/lib/queries/folder-mutations";
import { useFolderName } from "@/lib/queries/folders";
import { useSubscriptions } from "@/lib/queries/subscriptions";
import { useRenderCount } from "@/lib/render-probe";
import { FolderForm } from "./folder-form";
import { MoreIcon } from "./more-icon";
import { useRowMotion } from "./use-row-motion";

interface FolderHeaderProps {
  id: string;
  announce: (message: string) => void;
  /** Takes the focus, which was in this header, once the folder is deleted. */
  onRemoved: () => void;
}

/** Heads the blogs of one folder: its name, and a menu to rename or delete it. */
export function FolderHeader({ id, announce, onRemoved }: FolderHeaderProps) {
  const rowMotion = useRowMotion();
  useRenderCount(`FolderHeader:${id}`);
  const live = useFolderName(id);
  // Keep showing the last known name while the header animates out.
  const [name, setName] = useState(live ?? "");
  if (live !== null && live !== name) setName(live);
  const count = useSubscriptions((subs) => subs.filter((s) => s.folderId === id).length) ?? 0;

  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const rename = useRenameFolder(id);
  const remove = useDeleteFolder(id);
  const nameRef = useRef<HTMLAnchorElement>(null);
  const actionsRef = useRef<HTMLButtonElement>(null);
  // Rename and Delete move the focus on; the closing menu mustn't take it back.
  const keepFocus = useRef(false);

  function closeRename() {
    flushSync(() => setRenaming(false));
    actionsRef.current?.focus();
  }

  return (
    <motion.li
      {...rowMotion}
      // Only follows the rows that glide; renaming or new content never moves it.
      layoutDependency={0}
      className="sub-row"
    >
      <div className="sub-group">
        {renaming ? (
          <FolderForm
            initial={name}
            action="Save"
            pending={rename.isPending}
            error={rename.error}
            onSubmit={(next) =>
              next === name ? closeRename() : rename.mutate(next, { onSuccess: closeRename })
            }
            onCancel={closeRename}
          />
        ) : (
          <>
            <h2 className="min-w-0 flex-1">
              <Tooltip label={name} when={() => isTruncated(nameRef.current)}>
                <Link
                  ref={nameRef}
                  href={`/folders/${id}`}
                  dir="auto"
                  className="sub-title truncate"
                >
                  {name}
                </Link>
              </Tooltip>
            </h2>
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
                  aria-label={`Actions for ${name}`}
                >
                  <MoreIcon />
                </button>
              }
            >
              <MenuItem
                onSelect={() => {
                  keepFocus.current = true;
                  rename.reset();
                  setRenaming(true);
                }}
              >
                Rename
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                destructive
                onSelect={() => {
                  keepFocus.current = true;
                  remove.reset();
                  setConfirming(true);
                }}
              >
                Delete folder
              </MenuItem>
            </Menu>
          </>
        )}
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`Delete the folder ${name}`}
          description={
            count === 0
              ? "No blogs are in it."
              : `You keep following its ${count === 1 ? "blog, which moves" : `${count} blogs, which move`} to the top level.`
          }
          action="Delete folder"
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={() =>
            remove.mutate(undefined, {
              onSuccess: () => {
                setConfirming(false);
                announce(`Deleted the folder ${name}`);
              },
            })
          }
          onClosed={() => (remove.isSuccess ? onRemoved() : actionsRef.current?.focus())}
        />
      </div>
    </motion.li>
  );
}

/** Heads the blogs outside any folder, when there are folders. */
export function TopLevelHeader() {
  const rowMotion = useRowMotion();
  return (
    <motion.li
      {...rowMotion}
      // Only follows the rows that glide; renaming or new content never moves it.
      layoutDependency={0}
      className="sub-row"
    >
      <div className="sub-group">
        <h2 className="text-text-3 text-sm font-medium">No folder</h2>
      </div>
    </motion.li>
  );
}
