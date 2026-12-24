# gitmarat

A GitHub pull request, at GitHub's own URL with the host swapped:

```
https://github.com/ollama/ollama/pull/20855
https://gitmarat.com/ollama/ollama/pull/20855            Conversation
https://gitmarat.com/ollama/ollama/pull/20855/commits    Commits
https://gitmarat.com/ollama/ollama/pull/20855/files      Files changed
```

It runs entirely in the browser and reads `api.github.com` directly.

## Run it

```sh
bun install
bun run dev        # http://localhost:5180/ollama/ollama/pull/20855
```

GitHub allows 60 requests an hour without a token, which is twelve pull requests. The **GitHub token** button in the top bar takes a personal access token, which raises that to 5,000 and opens private repositories.

| Command | Does |
| --- | --- |
| `bun run dev` | dev server with hot reload, port 5180 |
| `bun run build` | type check and build `dist/` |
| `bun run preview` | serve `dist/` on port 5180 |
| `bun test` | tests |
| `bun run format` | Prettier |

## Where things are

React 19, TypeScript, Vite, react-router, TanStack Query, zustand. `src/routes.tsx` lists every URL, and the folders under `src/pages/` are named for what is on screen. The full map, and the rules that keep the Files changed tab fast, are in [AGENTS.md](AGENTS.md).
