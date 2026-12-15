/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_MOCK_API?: string
  readonly VITE_MOCK_ROUND_MS?: string
  readonly VITE_CHAIN_ID?: string
  readonly VITE_FISHCATCH_ADDRESS?: string
  readonly VITE_DEPLOY_BLOCK?: string
  readonly VITE_REOWN_PROJECT_ID?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
