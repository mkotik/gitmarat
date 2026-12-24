import type { PullRequestRef } from '@/github/types';

/** The draft of the comment box at the end of the conversation, which is where quotes go. */
export function conversationDraftKey({ owner, repo, number }: PullRequestRef): string {
  return `conversation ${owner}/${repo}#${number}`;
}
