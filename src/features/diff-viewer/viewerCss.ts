/** Rules for the inside of the diff library's shadow roots, where the page's stylesheets do not reach. */
export const viewerCss = `
  ::highlight(code-link) {
    color: var(--accent);
    text-decoration: underline;
  }
  ::highlight(code-match) {
    background-color: var(--match);
  }
  ::highlight(code-found) {
    background-color: var(--match-current);
  }
`;
