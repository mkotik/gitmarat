import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** How the reader likes the files tab laid out. The same for every pull request, and kept across visits. */
interface FilesLayout {
  sidebarOpen: boolean;
  /** In pixels. */
  sidebarWidth: number;
  /** The two panes of the sidebar. */
  filesPaneOpen: boolean;
  functionsPaneOpen: boolean;
  /** Whether long lines wrap. Off, they scroll sideways. */
  wrap: boolean;
}

export const DEFAULT_SIDEBAR_WIDTH = 296;

export const useFilesLayout = create<FilesLayout>()(
  persist(
    (): FilesLayout => ({
      sidebarOpen: true,
      sidebarWidth: DEFAULT_SIDEBAR_WIDTH,
      filesPaneOpen: true,
      functionsPaneOpen: true,
      wrap: true,
    }),
    { name: 'gitmarat:files-layout' },
  ),
);
