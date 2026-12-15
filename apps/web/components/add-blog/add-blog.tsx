"use client";

import { useRef } from "react";
import { Button } from "@/components/kit/button";
import { Dialog } from "@/components/kit/dialog";
import { useFolders } from "@/lib/queries/folders";
import { AddBlogForm } from "./add-blog-form";
import { closeAddBlog, openAddBlog, useAddBlogStore } from "./store";

/** The header's "Add blog" action, and the one dialog every other opener shares. */
export function AddBlog() {
  const open = useAddBlogStore((s) => s.open);
  const button = useRef<HTMLButtonElement>(null);
  // Loaded ahead, so the folder field is there when the dialog opens.
  useFolders((folders) => folders.length);

  return (
    <>
      <Button
        ref={button}
        variant="secondary"
        onClick={(event) => openAddBlog(event.currentTarget)}
      >
        Add blog
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => !next && closeAddBlog()}
        title="Add blog"
        returnFocus={() => {
          // The empty state's button is gone once the first blog is added.
          const { opener } = useAddBlogStore.getState();
          return opener?.isConnected ? opener : button.current;
        }}
      >
        <AddBlogForm />
      </Dialog>
    </>
  );
}
