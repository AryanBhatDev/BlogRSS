"use client";

import { useRef } from "react";
import { Button } from "@/components/kit/button";
import { Dialog } from "@/components/kit/dialog";
import { AddBlogForm } from "./add-blog-form";
import { closeAddBlog, openAddBlog, useAddBlogStore } from "./store";

/** The header's "Add blog" action, and the one dialog every other opener shares. */
export function AddBlog() {
  const open = useAddBlogStore((s) => s.open);
  const button = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button
        ref={button}
        variant="secondary"
        className="header-action shrink-0"
        onClick={(event) => openAddBlog(event.currentTarget)}
      >
        <PlusIcon />
        <span className="max-md:sr-only">Add blog</span>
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

/** The button's face on phones, where its label doesn't fit. */
function PlusIcon() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="size-4 md:hidden" fill="none">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
