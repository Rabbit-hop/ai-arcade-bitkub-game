// B owns this file. One place that hides "mock wallet" vs "real wallet" (C's web3 layer) from the screens.
import type { FishApi, ShopApi } from '../../../shared/web3-interface'
import { MOCK } from '../lib/api'
import { getLastMockTxHash, mockFishApi, mockShopApi, useMockWallet } from '../web3/mock'
import { useWeb3 } from '../web3/WalletProvider'

export interface Game {
  /** lower-case wallet address, null until connected */
  address: string | null
  /** connected AND on the right chain */
  chainOk: boolean
  /** opens the wallet picker (real) or fakes a connection (mock) */
  connect: () => void
  switchChain: () => Promise<void>
  disconnect: () => Promise<void>
  fish: FishApi
  shop: ShopApi
  walletError: string | null
  claimTxs: () => { claim?: string; reveal?: string; transfer?: string }
  txUrl: (hash: string) => string
}

function useMockGame(): Game {
  const w = useMockWallet()
  return {
    address: w.address?.toLowerCase() ?? null,
    chainOk: w.chainOk,
    connect: () => void w.connect(),
    switchChain: () => w.switchChain(),
    disconnect: () => w.disconnect(),
    fish: mockFishApi,
    shop: mockShopApi,
    walletError: null,
    claimTxs: () => ({ claim: getLastMockTxHash(), reveal: getLastMockTxHash(), transfer: getLastMockTxHash() }),
    txUrl: (h) => mockFishApi.explorerTxUrl(h),
  }
}

function useRealGame(): Game {
  const c = useWeb3()
  return {
    address: c.wallet.address?.toLowerCase() ?? null,
    chainOk: c.wallet.chainOk,
    connect: c.openConnectModal,
    switchChain: () => c.wallet.switchChain(),
    disconnect: () => c.wallet.disconnect(),
    fish: c.fish,
    shop: c.shop,
    walletError: c.walletError,
    claimTxs: () => ({ claim: c.lastTx.claimTxHash, reveal: c.lastTx.revealTxHash, transfer: c.lastTx.transferTxHash }),
    txUrl: (h) => c.fish.explorerTxUrl(h),
  }
}

// MOCK is a build-time constant, so the hook order never changes between renders.
export const useGame: () => Game = MOCK ? useMockGame : useRealGame
