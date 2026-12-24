# gitmarat: guidance for agents

gitmarat shows a GitHub pull request the way GitHub does, at the same URL with the host swapped:
`https://gitmarat.com/ollama/ollama/pull/20855` is `https://github.com/ollama/ollama/pull/20855`.
It is headed towards an editor-like Files changed tab, so the one thing it may never be is slow.

## How it is built

- React 19 and strict TypeScript, built by Vite. Bun installs the packages and runs the tests. React Compiler is on (`vite.config.ts`), so nothing is wrapped in `memo`, `useMemo` or `useCallback` by hand.
- A page in the browser and nothing else. It talks to `api.github.com` directly, and there is no server of its own. That is why it cannot use the `gh` command line tool.
- A GitHub token is optional for reading and needed for writing. It is kept in `localStorage` (`gitmarat:github-token`) and sent only to `api.github.com`. Without one GitHub allows 60 requests an hour.
- The page's Content-Security-Policy (in `index.html`) lets scripts come from the app's own files only and lets requests go to `api.github.com` only. Comments are drawn from HTML that GitHub rendered, and the policy is what stands between that HTML and the token. Keep it.

What a library does, so do not write it by hand:

|Library|Does|
|---|---|
|`@pierre/diffs`|parses the diff, highlights it in workers, draws only the lines near the screen, sticky file headers, line picking, room for comments between lines|
|`@octokit/core` and `plugin-paginate-rest`|requests to GitHub, errors, pages|
|`@github/relative-time-element`|"3 hours ago"|
|TanStack Query|what is loaded from GitHub|
|zustand|state that many components read a slice of|
|comlink|calls into our own worker|
|react-router|URLs|

What is ours, because no library does it for a diff without the rest of the repository: go to definition, the uses on the hover card and the functions panel (`code-index/symbols`), and search over the changed lines.

## URLs

They are GitHub's. `src/app/routes.tsx` is the whole table.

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

A folder under `features/` is one thing the reader sees or does, under the name they would give it. The three tabs are `conversation`, `commits` and `files-changed`.

```
index.html              the page: the policy, the entry
public/_redirects       sends every path to index.html on Netlify
src/
  main.tsx              entry
  app/                  routes, and what is on screen on every page
  components/           small pieces used by several features: Avatar, RelativeTime, MarkdownBody, toast/
  features/
    home/               "/"
    pull-request/       "/:owner/:repo/pull/:number": the header, the tab bar, the three tab panes
    conversation/       tab 1: timeline/ and sidebar/
    commits/            tab 2
    files-changed/      tab 3: puts together the five below, the toolbar, the layout, the shortcuts
    file-tree/          the folders and files on the left
    functions-panel/    the functions of the file being read
    diff-viewer/        the files and their lines, and the comments between lines
    code-search/        find in a file, search all files
    code-navigation/    the hover card, Cmd+click
    comments/           a thread, the box to write in, reactions, drafts
    review/             the pending review and the button that sends it
    github-token/       the dialog for the token
    code-index/         no UI: what is defined and used where, and search. Runs in a worker
      symbols/            how definitions are found in each language
  github/               api.github.com: client, queries, mutations, types, the token. No UI
  styles/               tokens.css (colours, type, sizes) and base.css (reset, buttons, labels)
```

Good places to start: `files-changed/FilesChangedTab.tsx` for the tab, `diff-viewer/DiffViewer.tsx` for everything the diff library is told, `diff-viewer/goTo.ts` for every jump, `github/queries.ts` and `github/mutations.ts` for every request.

## Staying fast

Measured on ollama/ollama#20855 (35 files, 6,700 lines) in WebKit: switching tabs takes 22 to 45ms and a scrolled frame 17ms, 95 of 100 under 30ms. The page holds 2,600 elements. Keep it there.

- **The files scroll in a box of their own**, which the diff library needs in order to draw only what is near the screen. The page header slides away with the first of that scrolling (`DiffViewer`).
- **Never React state per line.** The library owns the lines and draws them inside shadow roots. What happens to them goes through its options, one listener on the container (`useCodePointer`), or the CSS Custom Highlight API (`paintMatches`).
- **A file is redrawn when its `version` changes**, and `updateItems` raises it only for a file whose comments or folding changed.
- **Slow work goes in a worker.** The library highlights in its own; anything of ours that walks every line belongs in `code-index`.
- **No `wheel` or `touchmove` listener that comes and goes on `window`.** WebKit restyles the whole page for it, 100ms a time. React's `onWheel` is fine.
- **All three tabs stay in the page.** A closed one is hidden with `content-visibility: hidden` (`TabPane`). Not `display: none`, not `<Activity>`, not `inert`.
- **A component reads the slice of state it needs**: `useDiffView(diff, view => view.currentFile)`.
- **Everything loads at once.** `PullRequest` starts all its requests as it opens, whichever tab is showing. Do not make one wait for another.
- **No header but `Accept` on a request without a token** (`github/client.ts`, which is why it drops the one Octokit adds). Any other header costs a second round trip before each call.
- The diff library stays out of the first bundle: `FilesChangedTab` and `DiffSnippet` are loaded lazily.

When you add something to Files changed, measure a tab switch and a scroll before and after. Run old and new in turns: other work on the machine makes single runs jump.

## Keeping it readable

The test: someone who knows the app but has never seen the code finds a thing where they look first, and knows what a file holds from its name.

- A file holds one thing and is named after it: a component file after its component, a hook file after its hook, a file of state after what it holds, ending in `Store`.
- A file goes in the feature that uses it. A piece of UI that several features need and that knows nothing of them moves to `components/`. Not before.
- Features may use each other, in one direction only. `files-changed` and `pull-request` put features together, so nothing imports from them but the app and `pull-request`. When two features would need each other, pass the piece in as a prop, as the find bar is passed to `DiffViewer`.
- Imports from the same folder are `./Name`, from anywhere else `@/features/...`. Packages come first, CSS last.
- CSS sits beside the component that imports it. Only what several components share is in `styles/`.
- A test sits beside the file it checks and carries its name (`openDiff.test.ts`).
- `github`, `components` and `code-index` import nothing from other features.
- Every component that takes props has an interface for them, named after it and right above it. A function that is not a component says what it returns.
- Names say what a thing is: `DiffFileHeader`, not `Header`. No files called `utils`, `helpers` or `common`.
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
- Never log, print or store the GitHub token anywhere but `github/tokenStore.ts`.
