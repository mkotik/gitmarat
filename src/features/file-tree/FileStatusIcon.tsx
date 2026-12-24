import { DiffAddedIcon, DiffModifiedIcon, DiffRemovedIcon, DiffRenamedIcon, type Icon } from '@primer/octicons-react';
import type { FileStatus } from '@/features/diff-viewer/openDiff';

interface StatusMark {
  icon: Icon;
  meaning: string;
}

const marks: Record<FileStatus, StatusMark> = {
  added: { icon: DiffAddedIcon, meaning: 'Added' },
  modified: { icon: DiffModifiedIcon, meaning: 'Modified' },
  deleted: { icon: DiffRemovedIcon, meaning: 'Deleted' },
  renamed: { icon: DiffRenamedIcon, meaning: 'Renamed' },
};

interface FileStatusIconProps {
  status: FileStatus;
}

/** The small square that says whether a file was added, modified, deleted or renamed. */
export function FileStatusIcon({ status }: FileStatusIconProps) {
  const { icon: StatusIcon, meaning } = marks[status];
  return (
    <span className="file-status" data-status={status} title={meaning}>
      <StatusIcon aria-label={meaning} />
    </span>
  );
}
