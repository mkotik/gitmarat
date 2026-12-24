import { buildThreads, type ReviewThread } from '@/features/comments/reviewThreads';
import {
  isTimelineComment,
  isTimelineCommit,
  isTimelineReview,
  type Commit,
  type ReviewComment,
  type TimelineAction,
  type TimelineComment,
  type TimelineEvent,
  type TimelineReview,
  type User,
} from '@/github/types';

export interface CommitEntry {
  sha: string;
  /** The first line of the commit message. */
  title: string;
  url: string;
  /** The GitHub account of the author, when the commits have loaded and it has one. */
  author: User | null;
}

/** One thing in the conversation, top to bottom. */
export type TimelineItem =
  | { kind: 'comment'; key: string; comment: TimelineComment }
  | { kind: 'review'; key: string; review: TimelineReview; threads: ReviewThread[] }
  /** Commits pushed one after another, shown as one list. */
  | { kind: 'commits'; key: string; commits: CommitEntry[] }
  /** Merged, closed, review requested, labelled and so on. */
  | { kind: 'action'; key: string; action: TimelineAction };

/**
 * Lays out the conversation. GitHub sends it in three parts: the timeline of events, the
 * comments on lines of the diff (which the timeline leaves out), and the commits (which know
 * the authors' accounts, where the timeline has only their names).
 */
export function buildTimeline(
  events: TimelineEvent[],
  reviewComments: ReviewComment[],
  commits: Commit[],
): TimelineItem[] {
  const threads = threadsByReview(reviewComments);
  const authors = new Map(commits.map(commit => [commit.sha, commit.author]));
  const items: TimelineItem[] = [];

  events.forEach((event, position) => {
    if (isTimelineCommit(event)) {
      const entry: CommitEntry = {
        sha: event.sha,
        title: event.message.split('\n', 1)[0],
        url: event.html_url,
        author: authors.get(event.sha) ?? null,
      };
      const last = items.at(-1);
      if (last?.kind === 'commits') last.commits.push(entry);
      else items.push({ kind: 'commits', key: `commits ${event.sha}`, commits: [entry] });
    } else if (isTimelineComment(event)) {
      items.push({ kind: 'comment', key: `comment ${event.id}`, comment: event });
    } else if (isTimelineReview(event)) {
      const reviewThreads = threads.get(event.id) ?? [];
      // A reply in a thread is sent as a review of its own, with nothing in it. The reply is
      // already shown in its thread.
      const empty = event.state === 'commented' && !event.body_html && reviewThreads.length === 0;
      if (!empty && event.state !== 'pending') {
        items.push({ kind: 'review', key: `review ${event.id}`, review: event, threads: reviewThreads });
      }
    } else if (!(event.event === 'closed' && events[position - 1]?.event === 'merged')) {
      // Merging also closes, and GitHub says so twice. Once is enough.
      items.push({ kind: 'action', key: `${event.event} ${event.id ?? position}`, action: event });
    }
  });
  return items;
}

/** The threads on lines, by the review that started each. */
function threadsByReview(reviewComments: ReviewComment[]): Map<number, ReviewThread[]> {
  const byReview = new Map<number, ReviewThread[]>();
  for (const thread of buildThreads(reviewComments)) {
    const review = thread.comments[0].pull_request_review_id;
    if (review === null) continue;
    const ofReview = byReview.get(review);
    if (ofReview) ofReview.push(thread);
    else byReview.set(review, [thread]);
  }
  return byReview;
}
