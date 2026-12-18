import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  // Spotify only accepts loopback-IP redirect URIs, and the session cookie is
  // tied to the API host (127.0.0.1:5000). Serve the app on the same host and
  // fail instead of switching ports, since the redirect URI uses port 5173.
  //
  // npm run dev:phone also opens it to phones on the same Wi-Fi. They send
  // API requests to /api here, which is passed on to the API (see
  // src/utils/apiBaseUrl.js).
  //
  // For the camera on a phone the page must be https: Tailscale serve gives
  // it a *.ts.net address (see the README), which Vite must allow.
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: ['.ts.net'],
    proxy: {
      '/api': 'http://127.0.0.1:5000',
    },
  },
})
