import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// base './' pra funcionar em qualquer endereço (ex.: GitHub Pages em /nome-do-repo/)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: { port: 5190 },
})
