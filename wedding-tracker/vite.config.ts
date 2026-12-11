import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The Tracker reuses a few plain (non-React) files of the invitation project, for example the card
// image maker, so the card is drawn by the very same code. Keep both folders side by side.
const invite = fileURLToPath(new URL('../wedding-invite/src', import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@invite': invite } },
})
