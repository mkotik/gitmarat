import { create } from 'zustand';

/** GitHub counts requests by the hour: 60 without a token, 5,000 with one. */
export interface RateLimit {
  limit: number;
  remaining: number;
  /** When the count starts over, in milliseconds since 1970. */
  resetsAt: number;
}

interface GitHubSession {
  /** A personal access token, when the user has given one. */
  token: string | null;
  /** As of the last answer from GitHub. */
  rateLimit: RateLimit | null;
  setToken: (token: string | null) => void;
  noteRateLimit: (rateLimit: RateLimit) => void;
}

const TOKEN_KEY = 'gitmarat:github-token';

/** A browser that blocks site data throws on any use of localStorage. The app then runs without a saved token. */
function savedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Kept for this visit only.
  }
}

export const useGitHubSession = create<GitHubSession>(set => ({
  token: savedToken(),
  rateLimit: null,
  setToken: token => {
    saveToken(token);
    set({ token, rateLimit: null });
  },
  noteRateLimit: rateLimit => set({ rateLimit }),
}));
