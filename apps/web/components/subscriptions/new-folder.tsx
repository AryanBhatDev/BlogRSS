"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/kit/button";
import { useCreateFolder } from "@/lib/queries/folder-mutations";
import { FolderForm } from "./folder-form";

/** The page's "New folder" button, which turns into the name field when pressed. */
export function NewFolder({ announce }: { announce: (message: string) => void }) {
  const [naming, setNaming] = useState(false);
  const create = useCreateFolder();
  const buttonRef = useRef<HTMLButtonElement>(null);

  function close() {
    flushSync(() => setNaming(false));
    buttonRef.current?.focus();
  }

  return (
    <div className="border-line-1 flex min-h-12 items-center border-b px-4 py-2 md:px-6">
      {naming ? (
        <FolderForm
          action="Create"
          pending={create.isPending}
          error={create.error}
          onSubmit={(name) =>
            create.mutate(name, {
              onSuccess: (folder) => {
                announce(`Created the folder ${folder.name}`);
                close();
              },
            })
          }
          onCancel={close}
        />
      ) : (
        <Button
          ref={buttonRef}
          variant="secondary"
          onClick={() => {
            create.reset();
            setNaming(true);
          }}
        >
          New folder
        </Button>
      )}
    </div>
  );
}
