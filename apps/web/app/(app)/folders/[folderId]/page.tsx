import { River } from "@/components/river/river";
import { FolderTitle } from "@/components/views/folder-title";

/** One folder's view: the posts of every feed in it. */
export default async function FolderPage({ params }: { params: Promise<{ folderId: string }> }) {
  const { folderId } = await params;
  return (
    <>
      {/* The breadcrumb is the visible title (DESIGN-DIRECTIONS.md 3.3). */}
      <h1 dir="auto" className="sr-only">
        <FolderTitle folderId={folderId} />
      </h1>
      <River filter={{ folderId }} />
    </>
  );
}
