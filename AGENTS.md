# gitmarat: guidance for agents

gitmarat shows a GitHub pull request the way GitHub does, at the same URL with the host swapped:
`https://gitmarat.com/ollama/ollama/pull/20855` is `https://github.com/ollama/ollama/pull/20855`.
It is headed towards an editor-like Files changed tab, so the one thing it may never be is slow.

## How it is built

- React 19 and strict TypeScript, built by Vite. Bun installs the packages and runs the tests. React Compiler is on (`vite.config.ts`), so nothing is wrapped in `memo`, `useMemo` or `useCallback` by hand.
- A page in the browser and nothing else. It reads `api.github.com` directly: five requests a pull request, all started at once. There is no server of its own.
- react-router for the URLs, TanStack Query for what is loaded from GitHub, zustand for state that many components read a slice of.
- It writes to GitHub too: comments, replies, reactions, resolving, reviews (`pullRequestWrites.ts`). Comments of a review not submitted yet, and unfinished text, stay in `localStorage`.
- A GitHub token is optional for reading and needed for writing. It is kept in `localStorage` (`gitmarat:github-token`) and sent only to `api.github.com`. Without one GitHub allows 60 requests an hour.
- The page's Content-Security-Policy (in `index.html`) lets scripts come from the app's own files only and lets requests go to `api.github.com` only. Comments are drawn from HTML that GitHub rendered, and the policy is what stands between that HTML and the token. Keep it.

## URLs

They are GitHub's. `src/routes.tsx` is the whole table.

| URL | Shows |
| --- | --- |
| `/` | a box to paste a pull request link into |
| `/:owner/:repo/pull/:number` | Conversation |
| `/:owner/:repo/pull/:number/commits` | Commits |
| `/:owner/:repo/pull/:number/files` | Files changed. `/changes`, GitHub's newer name, redirects here |
| `...#diff-<sha256 of the path>` | that file on the Files changed tab, as on GitHub |
|`...#diff-<sha256>R12` (or `L12`)|line 12 of that file, in the new (or the old) version|

A new page takes the path GitHub gives the same page.

## Where things are

The folders under `pages/` are named for what is on screen, and nest the way the screen does.

```
index.html              the page: the policy, the entry
public/_redirects       sends every path to index.html on Netlify
src/
  main.tsx              entry
  routes.tsx            every URL and the page it opens
  app/                  on screen on every page: AppShell, TopBar, GitHubTokenDialog, ToastLine, NotFoundPage
  pages/
    home/               "/"
    pull-request/       "/:owner/:repo/pull/:number" and its tabs
      PullRequestPage     reads the URL
      PullRequest         the header, the tabs, the three tab panes
      TabPane             a tab that stays in the page while another is open
      pullRequestRoute    which pull request and tab a URL names, and the URL for one
      pullRequestQueries  the five requests to GitHub, and two more with a token
      pullRequestWrites   everything the page writes to GitHub
      pullRequestContext  which pull request, for the parts deep inside
      reviewThreads       comments on the diff grouped into threads
      pendingReviewStore  line comments that wait for their review to be submitted
      useScrollPerTab     each tab keeps its own place on the scrollbar
      header/             title, state badge, "wants to merge", the tab bar, ReviewChangesButton, ToTopButton
      conversation/       tab 1
        buildTimeline       GitHub's three lists laid out as one conversation
        timeline/           comments, reviews and their threads, commits, "merged" and the like
        sidebar/            reviewers, assignees, labels
      commits/            tab 2
      files-changed/      tab 3
        FilesToolbar        sidebar switch, search, totals, collapse all
        sidebar/            the left side
          file-tree/          the folders and files, the one being read marked
          functions/          the functions of the file being read
          search/             search across all files (Cmd+Shift+F), in the tree's place
        find/               FindBar: find in one file (Cmd+F), hanging from its header
        diff/               one file: its header and its rows, and when the rows are drawn
        code/               what happens to rows once drawn: finding them (rows), marks (highlights),
                            going to a line (goTo), Cmd+click and hover (useCodePointer, HoverCard)
        comments/           threads and new comments between the rows, the buttons on a line
        useReadingPosition  which file and line are being read as the page scrolls
        filesViewStore      per diff: folded files, the file being read, open comment boxes
        filesLayoutStore    kept across visits: sidebar width, open panes, wrapping
        codeSearchStore     what the find bar and the search look for
      components/         used by more than one part of the page: Avatar, UserName,
                          RelativeTime, MarkdownBody, DiffStat, CopyButton, LoadError, TabStatus
        comment/            CommentComposer, ThreadComments, Reactions, CommentActions, drafts
  diff/                 a diff from text to rows. No React.
    parseDiff             text to files, hunks and lines
    highlight             highlight.js. Only the worker imports it.
    rowsHtml, rows.css    the markup of a row and the CSS that draws it
    symbols/              where names are defined, what uses them, which functions a file has.
                          From Patchpair, cut down to one diff. Go, Java and JS/TS are read token by
                          token, other languages line by line.
    questions             what the page can ask the worker about the code, and the answers
    searchPattern, markup
    worker/               the worker, the messages it trades with the page, and DiffCode, which answers
    openDiff              the page's side: a `Diff` whose rows arrive file by file, and `diff.ask`
  github/               api.github.com. No React components.
    client                fetch, the token, errors, pages
    session               the token and the rate limit (zustand)
    types                 what GitHub sends, under GitHub's names
    pullRequestLink       a pasted link to a path in this app
    queryClient
  lib/                  no React, no GitHub: time
  shared/               used by more than one page: useDocumentTitle, toastStore, openTokenDialog
  styles/               tokens.css (colours, type, sizes) and base.css (reset, buttons, labels)
```

## Staying fast

Measured on ollama/ollama#20855 (35 files, 6,700 lines) in WebKit: the diff parses in 2ms and highlights in 45ms, both in the worker. Switching tabs takes 10 to 40ms. Keep it there.

- **A line of diff is one element.** `rowsHtml.ts` writes it and `rows.css` draws its numbers and its plus or minus as `::before` and `::after`. No component per line, no `flex` or `grid` on a line, no second element inside it for layout.
- **Rows are markup, not React.** The worker sends each file's rows as one string and `FileDiff` sets it as `innerHTML`. What happens to rows afterwards (marks, selections, the line under the pointer, comments) goes through the DOM: one listener on the container that reads `event.target`, the CSS Custom Highlight API for marks, one floating element moved to the line in use. Never React state per line.
- **Slow work goes in the worker.** Parsing, highlighting and anything else that walks every line runs in `diff/worker`, and the page stays free to scroll. If the page needs to know something about lines, the worker works it out and sends the answer.
- **Comments go between rows through portals.** `useLineSlots` puts an element after a line and React draws into it. Set the rows' `innerHTML` only when the rows change (`FileRows`), or the slots go with it.
- **No `wheel` or `touchmove` listener that comes and goes.** WebKit styles the whole document anew when one is added or removed on the window. It cost 100ms a tab switch.
- **The page asks, the worker answers.** Definitions, uses, outlines, find and search are questions in `questions.ts`, answered by `DiffCode` in a few milliseconds.
- **Rows come in chunks of 200 that the browser skips off screen** (`content-visibility: auto` on `.rows-chunk`). Leave it on, and leave the file's own rows element without it: with both, WebKit forgets heights and the page shrinks.
- **A file is drawn when it is near the screen**, or in an idle moment for diffs up to 60,000 rows (`useFileRows`). Nothing draws every file before the first paint.
- **All three tabs stay in the page.** A closed one is hidden with `content-visibility: hidden` (`TabPane`). Not `display: none`, not `<Activity>`, not `inert`: each of those cost 80 to 100ms a switch on this diff.
- **View switches are `data-` attributes that CSS reads** (`data-tree`, `data-collapsed`), so they redraw nothing.
- **A component reads the slice of state it needs.** `useFilesView(diff, view => view.collapsed.has(index))`: folding one file redraws one file.
- **Everything loads at once.** `PullRequest` starts all five requests as it opens, whichever tab is showing. Do not make one wait for another.
- **No header but `Accept` on a request without a token** (`client.ts`). Any other header costs a second round trip before each call.
- highlight.js stays out of the page's bundle. Check `bun run build`: it belongs in `diffWorker-*.js` only.

When you add something to Files changed, measure a tab switch and a scroll before and after.

## Keeping it readable

The test: someone who knows the app but has never seen the code finds a thing where they look first, and knows what a file holds from its name.

- A file holds one thing and is named after it: a component file after its component, a hook file after its hook, a file of state after what it holds, ending in `Store`.
- A file goes beside the one thing that uses it. When a second part of the page needs it, it moves to that page's `components/`. When a second page needs it, to `shared/`. Not before.
- CSS sits beside the component that imports it. Only what several components share is in `styles/`.
- A test sits beside the file it checks and carries its name (`parseDiff.test.ts`).
- `lib`, `diff` and `github` import no React components and nothing from `pages` or `app`. A page never imports another page.
- Every component that takes props has an interface for them, named after it and right above it. A function that is not a component says what it returns.
- Names say what a thing is: `FileDiffHeader`, not `Header`. No files called `utils`, `helpers` or `common`.
- Field names in `github/types.ts` are GitHub's own (`body_html`, `merged_at`), so they can be looked up in GitHub's documentation.
- Prettier decides the layout: `bun run format`.

When you move or rename a file, bring "Where things are" up to date in the same change.

## Commands

- `bun install`, then `bun run dev`: http://localhost:5180/ with hot reload. Try http://localhost:5180/ollama/ollama/pull/20855.
- `bun run build` type checks and builds `dist/`. `bun run preview` serves it on 5180, with the Content-Security-Policy that the dev server leaves off.
- `bun test` runs the tests. `bun run typecheck` checks types alone. `bun run format` formats.

## Checking a change

- `bun run build` and `bun test` must pass, and `bun run format` must leave nothing changed.
- For anything on the page, look at it: `bun run dev`, then the three tabs of a real pull request.
- For anything that touches loading, the worker or styles from outside, look at it under `bun run preview` too. The policy only applies there, and what it blocks fails without a word.
- Never test writing against somebody's real pull request. Point a build at a small local stand-in for api.github.com instead.
- Loading a pull request costs five of the 60 requests an hour, and nine on the dev server, where React's StrictMode mounts everything twice. Add a token (the GitHub token button) before a long session.

## Rules

- No em-dashes in any text the user sees.
- Icons are Octicons from `@primer/octicons-react`, imported by name.
- Every colour is a variable from `styles/tokens.css`, or names both modes with `light-dark()`.
- Never log, print or store the GitHub token anywhere but `github/session.ts`.
