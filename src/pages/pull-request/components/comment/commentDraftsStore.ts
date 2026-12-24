import { create } from 'zustand';

/** Comments being written, by the key of the box they are in. They outlast a reload. */
interface CommentDrafts {
  texts: Readonly<Record<string, string>>;
}

const STORAGE_KEY = 'gitmarat:comment-drafts';

function savedDrafts(): Record<string, string> {
  try {
    return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {}) as Record<string, string>;
  } catch {
    // Storage is off or was tampered with: start with none.
    return {};
  }
}

export const useCommentDrafts = create<CommentDrafts>(() => ({ texts: savedDrafts() }));

/** Keeps what is in a box. Null forgets it: the comment was sent, or given up. */
export function setDraft(key: string, text: string | null): void {
  const { [key]: _, ...others } = useCommentDrafts.getState().texts;
  const texts = text === null ? others : { ...others, [key]: text };
  useCommentDrafts.setState({ texts });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(texts));
  } catch {
    // Kept for this visit only.
  }
}

/** Puts a quote of a comment in a box, after what is there, and the cursor under it. */
export function quoteInto(key: string, markdown: string): void {
  const quote = markdown.trim().replace(/^/gm, '> ');
  const before = useCommentDrafts.getState().texts[key];
  setDraft(key, `${before ? `${before.trimEnd()}\n\n` : ''}${quote}\n\n`);
  // After React has put the text in the box.
  setTimeout(() => {
    const box = document.querySelector<HTMLTextAreaElement>(`textarea[data-draft="${CSS.escape(key)}"]`);
    box?.focus();
    box?.setSelectionRange(box.value.length, box.value.length);
  });
}
