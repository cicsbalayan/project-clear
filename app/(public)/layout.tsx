import { Suspense } from "react"

import { PublicTabs, PublicTabsLinks } from "@/components/public-tabs"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader>
        <Suspense fallback={<PublicTabsLinks pathname={null} query="" />}>
          <PublicTabs />
        </Suspense>
      </SiteHeader>
      <main className="mx-auto max-w-6xl px-4 sm:px-6">{children}</main>
      <SiteFooter />
    </>
  )
}
