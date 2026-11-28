/**
 * The public site renders the ledger as a chain of blocks in 3D. Pages
 * build a ChainScene on the server; the client turns it into geometry
 * and camera shots.
 */

export type BlockKind = "collection" | "expense" | "genesis"

export type ChainBlock = {
  id: string
  kind: BlockKind
  /** Whole centavos. */
  amount: number
  date: string
  description: string
  category: string
  eventName: string | null
  reference: string | null
  receiptUrl: string | null
}

/** Where a camera looks. Resolved against the chain's geometry on the client. */
export type ShotFocus = "overview" | "head" | "outflow" | "inflow" | "epochs" | "genesis"

export type ChainShot = {
  /** Matches the id of the page section it films. */
  id: string
  /** Section name on the camera bar. */
  label: string
  /** What the camera is pointed at. */
  shotName: string
  focus: ShotFocus
  /** Which blocks stay lit while this camera is live. */
  highlight: "all" | "expense" | "collection"
}

export type ChainScene = {
  /** Changes whenever the data changes, so the chain rebuilds. */
  key: string
  blocks: ChainBlock[]
  genesisLabel: string
  headLabel: string
  headValue: number
  shots: ChainShot[]
}

/** First 8 hex digits of a transaction's UUID: its short, real ID. */
export function shortId(id: string) {
  return id.replace(/-/g, "").slice(0, 8)
}

type Txn = {
  id: string
  occurredOn: string
  kind: "collection" | "expense"
  amountCentavos: number
  description: string
  category: string
  eventName: string | null
  reference: string | null
  receiptUrl: string | null
}

/** Oldest first, with a genesis block for the balance carried in. */
export function toBlocks(rows: Txn[], genesis: { id: string; date: string; amount: number; label: string }) {
  const blocks: ChainBlock[] = [
    {
      id: genesis.id,
      kind: "genesis",
      amount: genesis.amount,
      date: genesis.date,
      description: genesis.label,
      category: "",
      eventName: null,
      reference: null,
      receiptUrl: null,
    },
  ]
  // Cap the 3D chain; the ledger list below still shows every row.
  const recent = rows.slice(0, 240)
  for (let i = recent.length - 1; i >= 0; i--) {
    const r = recent[i]
    blocks.push({
      id: r.id,
      kind: r.kind,
      amount: r.amountCentavos,
      date: r.occurredOn,
      description: r.description,
      category: r.category,
      eventName: r.eventName,
      reference: r.reference,
      receiptUrl: r.receiptUrl,
    })
  }
  return blocks
}
