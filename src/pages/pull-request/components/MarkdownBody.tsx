import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import { pullRequestPathFrom } from '@/github/pullRequestLink';
import 'github-markdown-css/github-markdown.css';
import './MarkdownBody.css';

interface MarkdownBodyProps {
  /** Markdown that GitHub has already rendered and cleaned (`body_html`). */
  html: string;
}

/**
 * A description or comment, drawn as GitHub draws it. The markup is GitHub's own, the same it
 * serves on github.com, and the page's Content-Security-Policy runs no script found in it.
 */
export function MarkdownBody({ html }: MarkdownBodyProps) {
  const navigate = useNavigate();

  /** A link to another pull request on GitHub opens that pull request here. */
  function openPullRequestsHere(event: MouseEvent<HTMLDivElement>): void {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const link = (event.target as Element).closest('a');
    if (!link || link.origin !== 'https://github.com') return;
    const path = pullRequestPathFrom(link.href);
    if (path === null) return;
    event.preventDefault();
    void navigate(path);
  }

  return <div className="markdown-body" onClick={openPullRequestsHere} dangerouslySetInnerHTML={{ __html: html }} />;
}
