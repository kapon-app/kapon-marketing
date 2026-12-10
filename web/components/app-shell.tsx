import type { ReactNode } from "react";
import { Suspense } from "react";
import { connection } from "next/server";
import { isPending } from "@/lib/format";
import { listProposals } from "@/lib/server/store";
import { Sidebar, SidebarView } from "./sidebar";
import { Topbar, TopbarView } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#f5f6f8]">
      <Suspense fallback={<SidebarView pathname="" />}>
        <SidebarLive />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Suspense fallback={<TopbarView title="Kapon" />}>
          <Topbar />
        </Suspense>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

async function SidebarLive() {
  await connection();
  const proposals = await listProposals();
  const pending = proposals.filter((proposal) => isPending(proposal.status)).length;
  return <Sidebar pendingCount={pending} />;
}
