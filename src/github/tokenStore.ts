import { create } from 'zustand';

/** GitHub counts requests by the hour: 60 without a token, 5,000 with one. */
interface RateLimit {
  limit: number;
  remaining: number;
  resetsAt: Date;
}

interface TokenStore {
  /** A personal access token, when the user has given one. */
  token: string | null;
  /** As of the last answer from GitHub. */
  rateLimit: RateLimit | null;
  setToken: (token: string | null) => void;
  /** Reads the limit off an answer of GitHub. */
  noteRateLimit: (headers: Headers) => void;
}

const STORAGE_KEY = 'gitmarat:github-token';

/** A browser that blocks site data throws on any use of localStorage. The app then runs without a saved token. */
function savedToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Kept for this visit only.
  }
}

/** The user's GitHub token. It is kept in this browser and sent to api.github.com only. */
export const useTokenStore = create<TokenStore>(set => ({
  token: savedToken(),
  rateLimit: null,
  setToken: token => {
    saveToken(token);
    set({ token, rateLimit: null });
  },
  noteRateLimit: headers => {
    const limit = headers.get('x-ratelimit-limit');
    const remaining = headers.get('x-ratelimit-remaining');
    const reset = headers.get('x-ratelimit-reset');
    if (limit === null || remaining === null || reset === null) return;
    set({
      rateLimit: { limit: Number(limit), remaining: Number(remaining), resetsAt: new Date(Number(reset) * 1000) },
    });
  },
}));

export function useSignedIn(): boolean {
  return useTokenStore(({ token }) => token !== null);
}
