import { SmileyIcon } from '@primer/octicons-react';
import { useState } from 'react';
import { showToast } from '@/components/toast/toastStore';
import { describeError } from '@/github/describeError';
import { toggleReaction, type WrittenComment } from '@/github/mutations';
import { usePullRequestRef } from '@/github/PullRequestContext';
import { useSignedIn } from '@/github/tokenStore';
import type { ReactionContent, ReactionCounts } from '@/github/types';

const emoji: Record<ReactionContent, string> = {
  '+1': '👍',
  '-1': '👎',
  laugh: '😄',
  hooray: '🎉',
  confused: '😕',
  heart: '❤️',
  rocket: '🚀',
  eyes: '👀',
};
const contents = Object.keys(emoji) as ReactionContent[];

interface ReactionsProps {
  written: WrittenComment;
  counts: ReactionCounts | undefined;
}

/** The reactions under a comment. With a token a click adds one's own, or takes it back. */
export function Reactions({ written, counts }: ReactionsProps) {
  const pullRequestRef = usePullRequestRef();
  const signedIn = useSignedIn();
  const [choosing, setChoosing] = useState(false);
  const [sending, setSending] = useState(false);
  const shown = contents.filter(content => choosing || (counts?.[content] ?? 0) > 0);
  if (!signedIn && shown.length === 0) return null;

  async function toggle(content: ReactionContent): Promise<void> {
    setChoosing(false);
    setSending(true);
    try {
      await toggleReaction(pullRequestRef, written, content);
    } catch (error) {
      showToast({ text: `Could not react. ${describeError(error).message}` });
    }
    setSending(false);
  }

  return (
    <div className="reactions">
      {signedIn && (
        <button
          className="button icon"
          type="button"
          title="Add a reaction"
          aria-label="Add a reaction"
          aria-expanded={choosing}
          onClick={() => setChoosing(!choosing)}
        >
          <SmileyIcon />
        </button>
      )}
      {shown.map(content => (
        <button
          key={content}
          className="reaction"
          type="button"
          aria-label={content}
          disabled={!signedIn || sending}
          onClick={() => void toggle(content)}
        >
          {emoji[content]} {counts?.[content] || ''}
        </button>
      ))}
    </div>
  );
}
