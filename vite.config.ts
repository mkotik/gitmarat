import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// Vite's dev client works through an inline script, which the page's Content-Security-Policy
// refuses. The built page keeps the policy.
const devWithoutPolicy: Plugin = {
  name: 'dev-without-policy',
  apply: 'serve',
  transformIndexHtml: html => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>\n?/, ''),
};

export default defineConfig({
  // React Compiler memoizes every component and hook, so nothing here is wrapped in memo,
  // useMemo or useCallback by hand.
  plugins: [react(), babel({ presets: [reactCompilerPreset()] }), devWithoutPolicy],
  resolve: { alias: { '@': '/src' } },
  worker: { format: 'es' },
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
});
