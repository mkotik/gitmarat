import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { GitHubError } from '@/github/client';
import { useGitHubSession } from '@/github/session';
import { openTokenDialog } from '@/shared/openTokenDialog';
import { usePullRequestRef } from '../../pullRequestContext';
import { previewMarkdown } from '../../pullRequestWrites';
import { MarkdownBody } from '../MarkdownBody';
import { setDraft, useCommentDrafts } from './commentDraftsStore';
import { MarkdownToolbar } from './MarkdownToolbar';
import './CommentComposer.css';

/** A button that does something with what was written. */
export interface ComposerAction {
  label: string;
  /** Resolves once it is done. When it fails, the text stays and the reason shows. */
  run: (text: string) => Promise<void>;
  disabled?: boolean;
}

interface CommentComposerProps {
  /** Keeps the text of this box apart from that of every other on the site. */
  draftKey: string;
  /** What the box is for: "Add a comment". */
  label: string;
  /** What it starts with, when it changes something already written. */
  initialText?: string;
  /** The last one is the main one, which Cmd+Enter does. */
  actions: ComposerAction[];
  onCancel?: () => void;
  /** Whether it can be sent with nothing in it, as an approval can. */
  mayBeEmpty?: boolean;
  /** The code of the lines commented on, for a button that suggests a change to them. */
  suggestionFor?: string;
  autoFocus?: boolean;
}

function problemOf(error: unknown): string {
  if (!(error instanceof GitHubError)) return error instanceof Error ? error.message : String(error);
  if (error.status === 401 || error.status === 403 || error.status === 404)
    return `GitHub refused: ${error.message}. The token may not be allowed to write to this repository.`;
  return `GitHub refused: ${error.message}`;
}

/** Where a comment is written: markdown, with a preview as GitHub will draw it. */
export function CommentComposer({
  draftKey,
  label,
  initialText = '',
  actions,
  onCancel,
  mayBeEmpty = false,
  suggestionFor,
  autoFocus = false,
}: CommentComposerProps) {
  const signedIn = useGitHubSession(session => session.token !== null);
  const text = useCommentDrafts(({ texts }) => texts[draftKey]) ?? initialText;
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    // Not the autoFocus attribute, which would also scroll the page.
    if (autoFocus) box.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  if (!signedIn) {
    return (
      <div className="composer composer-signed-out">
        <span>Writing to GitHub needs your token.</span>
        <button className="button primary" type="button" onClick={openTokenDialog}>
          Add a GitHub token
        </button>
        {onCancel && (
          <button className="button" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    );
  }

  const empty = !mayBeEmpty && text.trim() === '';

  async function run(action: ComposerAction): Promise<void> {
    if (empty || sending || action.disabled) return;
    setSending(true);
    setProblem(null);
    try {
      await action.run(text);
      setDraft(draftKey, null);
      setPreviewing(false);
    } catch (error) {
      setProblem(problemOf(error));
    }
    setSending(false);
  }

  function cancel(): void {
    setDraft(draftKey, null);
    onCancel?.();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void run(actions.at(-1)!);
    } else if (event.key === 'Escape' && onCancel && text === initialText) cancel();
  }

  return (
    <div className="composer" onKeyDown={onKeyDown}>
      <div className="composer-bar">
        <button type="button" aria-pressed={!previewing} onClick={() => setPreviewing(false)}>
          Write
        </button>
        <button type="button" aria-pressed={previewing} onClick={() => setPreviewing(true)}>
          Preview
        </button>
        {!previewing && <MarkdownToolbar box={box} suggestionFor={suggestionFor} />}
      </div>
      {previewing ? (
        <MarkdownPreview text={text} />
      ) : (
        <textarea
          ref={box}
          data-draft={draftKey}
          value={text}
          placeholder={label}
          aria-label={label}
          readOnly={sending}
          onChange={event => setDraft(draftKey, event.target.value)}
        />
      )}
      {problem && (
        <p className="composer-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="composer-actions">
        {onCancel && (
          <button className="button" type="button" disabled={sending} onClick={cancel}>
            Cancel
          </button>
        )}
        {actions.map((action, at) => (
          <button
            key={action.label}
            className={at === actions.length - 1 ? 'button primary' : 'button'}
            type="button"
            disabled={empty || sending || action.disabled}
            title={at === actions.length - 1 ? 'Cmd+Enter' : undefined}
            onClick={() => void run(action)}
          >
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface MarkdownPreviewProps {
  text: string;
}

function MarkdownPreview({ text }: MarkdownPreviewProps) {
  const pullRequestRef = usePullRequestRef();
  const { data, error } = useQuery({
    queryKey: ['markdown-preview', pullRequestRef, text],
    queryFn: () => previewMarkdown(pullRequestRef, text),
    enabled: text.trim() !== '',
    staleTime: Infinity,
  });
  return (
    <div className="composer-preview">
      {text.trim() === '' ? (
        'Nothing to preview'
      ) : error ? (
        problemOf(error)
      ) : data === undefined ? (
        'Loading preview'
      ) : (
        <MarkdownBody html={data} />
      )}
    </div>
  );
}
