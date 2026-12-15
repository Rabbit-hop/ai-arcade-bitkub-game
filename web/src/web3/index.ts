// web/src/web3/index.ts
export {
  explorerAddressUrl,
  explorerTxUrl,
  getDeployBlock,
  getFishCatchAddress,
  getReownProjectId,
  kubMainnet,
  kubTestnet,
  TARGET_CHAIN,
  TARGET_CHAIN_ID,
} from "./chains";
export { getKubPublicClient, wagmiConfig } from "./config";
export {
  isRateLimitError,
  isUserRejectedError,
  toFriendlyWeb3Error,
  WalletActionError,
} from "./errors";
export {
  createOnChainFishApi,
  FISH_CATCH_ABI,
  getLastFishTxMeta,
  invalidateFishCache,
  type ActiveSignerContext,
  type FishTxMeta,
} from "./fish";
export {
  getLastMockTxHash,
  mockFishApi,
  mockWalletApi,
  subscribeMockWallet,
  useMockWallet,
} from "./mock";
export {
  useFishApi,
  useWalletApi,
  useWeb3,
  WalletProvider,
  type Web3ContextValue,
} from "./WalletProvider";
