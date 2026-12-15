"use client";

import { useFolderName } from "@/lib/queries/folders";

export function FolderTitle({ folderId }: { folderId: string }) {
  return useFolderName(folderId) ?? "Folder not found";
}
