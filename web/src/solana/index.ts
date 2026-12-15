// B owns this file. Solana bonus feature: connect a Solana wallet (Phantom / Solflare) and write the round result
// on Solana as a Memo transaction ("proof of catch"). KUB stays the main chain; Solana is an optional cross-chain record.
// Cluster defaults to devnet (free faucet: https://faucet.solana.com). Set VITE_SOLANA_CLUSTER=mainnet-beta to go live.
import { useCallback, useEffect, useState } from 'react'
import { MOCK } from '../lib/api'

export const CLUSTER = (import.meta.env.VITE_SOLANA_CLUSTER || 'devnet') as 'devnet' | 'testnet' | 'mainnet-beta'
const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'

interface SolProvider {
  publicKey?: { toString(): string } | null
  isConnected?: boolean
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } } | void>
  disconnect(): Promise<void>
  signAndSendTransaction(tx: unknown): Promise<{ signature: string }>
}
interface SolWindow { phantom?: { solana?: SolProvider }; solana?: SolProvider; solflare?: SolProvider }

function findProvider(): SolProvider | null {
  const w = window as unknown as SolWindow
  return w.phantom?.solana ?? w.solflare ?? w.solana ?? null
}

export const explorerUrl = (sig: string) => `https://explorer.solana.com/tx/${sig}${CLUSTER === 'mainnet-beta' ? '' : `?cluster=${CLUSTER}`}`

export interface ProofInput { room: string; fish: number; rank: number; kubAddress: string }
export interface Proof { signature: string; url: string; memo: string; mock: boolean }

/** one short line, well under the 566-byte memo limit */
export const proofMemo = (p: ProofInput) => `KUBCAST|room=${p.room}|fish=${p.fish}|rank=${p.rank}|kub=${p.kubAddress}|t=${Math.floor(Date.now() / 1000)}`

async function randomBase58(bytes: number): Promise<string> {
  const { PublicKey } = await import('@solana/web3.js')
  // PublicKey is only used here as a base58 encoder for the mock
  const out: string[] = []
  for (let i = 0; i < bytes; i += 32) out.push(new PublicKey(crypto.getRandomValues(new Uint8Array(32))).toBase58())
  return out.join('')
}

let mockAddr: string | null = null

export interface SolanaWallet {
  address: string | null
  available: boolean
  busy: boolean
  error: string | null
  connect: () => Promise<void>
  disconnect: () => Promise<void>
  /** writes the Memo tx; connects first if needed */
  writeProof: (p: ProofInput) => Promise<Proof>
}

export function useSolana(): SolanaWallet {
  const [address, setAddress] = useState<string | null>(MOCK ? mockAddr : null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const available = MOCK || findProvider() !== null

  // silently restore an already-approved connection
  useEffect(() => {
    if (MOCK) return
    const p = findProvider()
    if (!p) return
    p.connect({ onlyIfTrusted: true }).then((r) => {
      const pk = (r && 'publicKey' in r ? r.publicKey : p.publicKey)?.toString()
      if (pk) setAddress(pk)
    }).catch(() => { /* not approved yet: stay disconnected */ })
  }, [])

  const connect = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      if (MOCK) {
        mockAddr ??= await randomBase58(32)
        setAddress(mockAddr)
        return
      }
      const p = findProvider()
      if (!p) throw new Error('No Solana wallet found. Install Phantom or Solflare first.')
      const r = await p.connect()
      const pk = (r && 'publicKey' in r ? r.publicKey : p.publicKey)?.toString()
      if (!pk) throw new Error('Could not connect to Solana')
      setAddress(pk)
    } catch (e) {
      setError(friendly(e))
      throw e
    } finally {
      setBusy(false)
    }
  }, [])

  const disconnect = useCallback(async () => {
    try { await findProvider()?.disconnect() } catch { /* ignore */ }
    mockAddr = null
    setAddress(null)
  }, [])

  const writeProof = useCallback(async (input: ProofInput): Promise<Proof> => {
    setError(null)
    setBusy(true)
    try {
      const memo = proofMemo(input)
      if (MOCK) {
        if (!mockAddr) mockAddr = await randomBase58(32)
        setAddress(mockAddr)
        await new Promise((r) => setTimeout(r, 900))
        const signature = await randomBase58(64)
        return { signature, url: explorerUrl(signature), memo, mock: true }
      }
      const p = findProvider()
      if (!p) throw new Error('No Solana wallet found. Install Phantom or Solflare first.')
      let pk = p.publicKey?.toString()
      if (!pk) {
        const r = await p.connect()
        pk = (r && 'publicKey' in r ? r.publicKey : p.publicKey)?.toString()
      }
      if (!pk) throw new Error('Could not connect to Solana')
      setAddress(pk)
      const web3 = await import('@solana/web3.js')
      const conn = new web3.Connection(web3.clusterApiUrl(CLUSTER), 'confirmed')
      const payer = new web3.PublicKey(pk)
      const ix = new web3.TransactionInstruction({
        programId: new web3.PublicKey(MEMO_PROGRAM),
        keys: [{ pubkey: payer, isSigner: true, isWritable: false }],
        data: new TextEncoder().encode(memo) as unknown as Buffer,
      })
      const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash()
      const tx = new web3.Transaction({ feePayer: payer, blockhash, lastValidBlockHeight }).add(ix)
      const { signature } = await p.signAndSendTransaction(tx)
      await conn.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, 'confirmed')
      return { signature, url: explorerUrl(signature), memo, mock: false }
    } catch (e) {
      setError(friendly(e))
      throw e
    } finally {
      setBusy(false)
    }
  }, [])

  return { address, available, busy, error, connect, disconnect, writeProof }
}

function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  const code = (e as { code?: number } | null)?.code
  if (code === 4001 || /reject|denied|cancel/i.test(m)) return 'You cancelled in your Solana wallet. No problem, you can try again.'
  if (/insufficient|0x1|debit an account|no record of a prior credit/i.test(m)) return `Not enough SOL on ${CLUSTER}. Get free SOL at faucet.solana.com`
  if (/Solana wallet|connect to Solana/.test(m)) return m
  return `Solana transaction failed: ${m.slice(0, 100)}`
}
