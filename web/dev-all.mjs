// one command for local dev: API (3001) + Vite together. `pnpm dev`
import { spawn } from 'node:child_process'
const run = (args) => spawn(process.execPath, args, { stdio: 'inherit' })
const api = run(['dev-server.ts'])
const web = run(['node_modules/vite/bin/vite.js'])
const stop = () => { api.kill(); web.kill() }
process.on('SIGINT', stop); process.on('exit', stop)
api.on('exit', (c) => { if (c) { console.error('API exited', c); stop(); process.exit(c) } })
web.on('exit', () => { stop(); process.exit(0) })
