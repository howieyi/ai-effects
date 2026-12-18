import { cpSync } from 'node:fs'
import { defineConfig } from 'vite'

// Serve the runtime from the same origin as the model, including in preview.
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/vision/wasm', { recursive: true })
export default defineConfig({
  server: { port: 5177 },
})
