import type { Commit } from '@/github/types';

export interface CommitDay {
  /** "Dec 23, 2026", in the reader's time zone. */
  day: string;
  commits: Commit[];
}

/** Splits commits, which come oldest first, wherever the day they were committed on changes. */
export function groupCommitsByDay(commits: Commit[]): CommitDay[] {
  const days: CommitDay[] = [];
  for (const commit of commits) {
    const day = new Date(commit.commit.committer.date).toLocaleDateString('en', { dateStyle: 'medium' });
    const last = days.at(-1);
    if (last?.day === day) last.commits.push(commit);
    else days.push({ day, commits: [commit] });
  }
  return days;
}
