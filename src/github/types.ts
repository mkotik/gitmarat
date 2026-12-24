/*
 * What GitHub's REST API sends, cut down to the fields this app reads. Names are GitHub's own,
 * so a field here can be looked up in their documentation as it is.
 */

/** Which pull request: the three parts of its URL. */
export interface PullRequestRef {
  owner: string;
  repo: string;
  number: number;
}

export interface User {
  login: string;
  avatar_url: string;
  html_url: string;
  type: string;
}

export interface Label {
  id: number;
  name: string;
  /** Six hex digits, without the `#`. */
  color: string;
}

export interface Branch {
  /** `owner:branch`. */
  label: string;
  /** The branch name alone. */
  ref: string;
  sha: string;
  /** Null when the fork the branch was on is gone. */
  repo: { full_name: string } | null;
}

export interface PullRequest {
  number: number;
  title: string;
  state: 'open' | 'closed';
  draft: boolean;
  merged: boolean;
  merged_at: string | null;
  merged_by: User | null;
  user: User;
  /** The description as it was written, in markdown. */
  body?: string | null;
  /** The description, as rendered markdown. */
  body_html?: string | null;
  created_at: string;
  html_url: string;
  author_association: string;
  commits: number;
  additions: number;
  deletions: number;
  changed_files: number;
  comments: number;
  review_comments: number;
  base: Branch;
  head: Branch;
  labels: Label[];
  assignees: User[];
  requested_reviewers: User[];
}

export interface GitSignature {
  name: string;
  date: string;
}

export interface Commit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: GitSignature;
    committer: GitSignature;
    verification?: { verified: boolean };
  };
  /** The GitHub account behind the commit's author. Null when the email matches none. */
  author: User | null;
}

/** How many people reacted to a comment with each of GitHub's emoji. */
export type ReactionContent = '+1' | '-1' | 'laugh' | 'hooray' | 'confused' | 'heart' | 'rocket' | 'eyes';
export type ReactionCounts = Record<ReactionContent, number>;

/** Which file a line number is of: the old one (`LEFT`, deleted lines) or the new one. */
export type DiffSide = 'LEFT' | 'RIGHT';

/** A comment on a line of the diff. */
export interface ReviewComment {
  id: number;
  /** The review it was sent with. */
  pull_request_review_id: number | null;
  /** The comment that started the thread, when this one is a reply. */
  in_reply_to_id?: number;
  user: User;
  /** As it was written, in markdown. */
  body?: string;
  body_html?: string;
  created_at: string;
  html_url: string;
  author_association: string;
  path: string;
  /** The hunk the comment is on, down to the line it is about. */
  diff_hunk: string;
  /** Null once the line is no longer in the diff: the thread is outdated. */
  position: number | null;
  /** The line it is on, or the last of several. Null when the thread is outdated, or on the whole file. */
  line: number | null;
  side: DiffSide;
  /** The first line, when it is about several. */
  start_line: number | null;
  start_side: DiffSide | null;
  subject_type?: 'line' | 'file';
  reactions?: ReactionCounts;
}

export type ReviewState = 'commented' | 'approved' | 'changes_requested' | 'dismissed' | 'pending';

/* The timeline is a list of events of some thirty kinds. Three have a shape of their own. */

export interface TimelineComment {
  event: 'commented';
  id: number;
  user: User;
  created_at: string;
  body?: string;
  body_html?: string;
  html_url: string;
  author_association: string;
  reactions?: ReactionCounts;
}

export interface TimelineReview {
  event: 'reviewed';
  id: number;
  user: User;
  state: ReviewState;
  submitted_at: string;
  body?: string | null;
  body_html?: string | null;
  html_url: string;
  author_association: string;
}

export interface TimelineCommit {
  event: 'committed';
  sha: string;
  message: string;
  html_url: string;
  author: GitSignature;
}

/** Every other event: somebody did something at some time. What else is set depends on `event`. */
export interface TimelineAction {
  event: string;
  id?: number;
  actor: User | null;
  created_at: string;
  commit_id?: string | null;
  label?: Label;
  rename?: { from: string; to: string };
  assignee?: User;
  requested_reviewer?: User;
  requested_team?: { name: string };
  /** On `cross-referenced`: the issue or pull request that mentions this one. */
  source?: { issue?: { number: number; title: string; html_url: string } };
}

export type TimelineEvent = TimelineComment | TimelineReview | TimelineCommit | TimelineAction;

export function isTimelineComment(event: TimelineEvent): event is TimelineComment {
  return event.event === 'commented';
}

export function isTimelineReview(event: TimelineEvent): event is TimelineReview {
  return event.event === 'reviewed';
}

export function isTimelineCommit(event: TimelineEvent): event is TimelineCommit {
  return event.event === 'committed';
}
