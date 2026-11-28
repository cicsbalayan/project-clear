import { Suspense } from "react"

import { ChainHeader } from "@/components/chain/chain-header"
import { ChainStage } from "@/components/chain/chain-stage"
import { PublicTabs, PublicTabsLinks } from "@/components/public-tabs"
import { SiteFooter } from "@/components/site-chrome"

/**
 * Public site: the ledger as a 3D chain of blocks, filmed from a different
 * camera for every section. The canvas lives here so it persists, and
 * camera moves carry over, when switching between Overview and Events.
 */
export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="chain-theme relative isolate min-h-svh overflow-x-clip">
      <ChainStage />
      <ChainHeader
        tabs={
          <Suspense fallback={<PublicTabsLinks pathname={null} query="" />}>
            <PublicTabs />
          </Suspense>
        }
      />
      {/* Click-through, so blocks in the scene behind can be hovered and
          clicked; panels and the footer opt back in. */}
      <div id="chain-content" className="pointer-events-none relative z-10">
        <main>{children}</main>
        <div className="pointer-events-auto">
          <SiteFooter />
        </div>
      </div>
    </div>
  )
}
