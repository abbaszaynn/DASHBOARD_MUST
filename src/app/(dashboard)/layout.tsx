"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarTrigger,
  SidebarInset,
  SidebarFooter,
} from "@/components/ui/sidebar";

import { Home, TrendingUp, Flag, Users, FileText, ShieldCheck, Activity, Lock, Gavel, Scale, Database, Drama, Network, Stamp, Building2 } from "lucide-react";
import { UserNav } from "@/components/user-nav";
import { cn } from "@/lib/utils";

// Grouped by what an officer is doing, rather than one flat list: collection
// (what we gathered), casework (what needs a decision), analysis (why the
// pipeline concluded what it did), governance (the paper trail).
const navSections = [
  {
    label: "Overview",
    items: [
      { href: "/", icon: Home, label: "Command Center" },
      { href: "/trend-analysis", icon: TrendingUp, label: "Trend Analysis" },
    ],
  },
  {
    label: "Collection",
    items: [
      { href: "/apify-records", icon: Database, label: "Apify Records" },
      { href: "/user-monitoring", icon: Users, label: "User Monitoring" },
    ],
  },
  {
    label: "Casework",
    items: [
      { href: "/review-queue", icon: Gavel, label: "Review Queue" },
      { href: "/sanctions", icon: Stamp, label: "Authority Sanction" },
      { href: "/referrals", icon: Building2, label: "Department Action" },
      { href: "/flagged-content", icon: Flag, label: "Flagged Content" },
    ],
  },
  {
    label: "Analysis",
    items: [
      { href: "/campaigns", icon: Network, label: "Campaign Clustering" },
      { href: "/sarcasm", icon: Drama, label: "Sarcasm Signal" },
    ],
  },
  {
    label: "Governance",
    items: [
      { href: "/legal-framework", icon: Scale, label: "Legal Framework" },
      { href: "/reports", icon: FileText, label: "Reports" },
    ],
  },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <SidebarProvider>
      <Sidebar side="left" variant="sidebar" collapsible="icon" className="border-r border-border/40">
        <SidebarHeader className="border-b border-border/40 bg-sidebar/50 backdrop-blur">
          <div className="flex items-center gap-3 p-3">
            <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-sm">
              <img src="/logo.png" alt="MUST Security Logo" className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-col gap-0.5 leading-none">
              <span className="font-bold tracking-wider text-foreground">MUST</span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Security</span>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent>
          {navSections.map((section) => (
            <div key={section.label} className="px-2 pt-3">
              <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70 group-data-[collapsible=icon]:hidden">
                {section.label}
              </p>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.href} className="mb-0.5">
                    <Link href={item.href} passHref>
                      <SidebarMenuButton
                        tooltip={item.label}
                        isActive={pathname === item.href}
                        className={cn(
                          "transition-all duration-200 hover:bg-primary/10 hover:text-primary data-[active=true]:bg-primary/15 data-[active=true]:text-primary data-[active=true]:shadow-[inset_3px_0_0_0_hsl(var(--primary))]",
                          "h-9 text-sm font-medium tracking-wide"
                        )}
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </Link>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </div>
          ))}
        </SidebarContent>
        <SidebarFooter className="border-t border-border/40 p-4">
          <div className="rounded-md bg-card/50 p-3 border border-border/50">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="h-4 w-4 text-primary" />
              <span className="text-xs font-mono font-semibold text-primary">SYSTEM STATUS</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>OPERATIONAL</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono mt-1">
              <Lock className="h-3 w-3" />
              <span>SECURE CONN.</span>
            </div>
          </div>
          <Link
            href="/privacy"
            className="block text-center text-[10px] text-muted-foreground hover:text-primary transition-colors font-mono uppercase tracking-wider mt-1"
          >
            Privacy & Data Policy
          </Link>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0 bg-background/50">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border/40 bg-background/80 px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="flex items-center gap-4">
            <SidebarTrigger />
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-primary/5 border border-primary/10">
              <ShieldCheck className="h-3 w-3 text-primary" />
              <span className="text-xs font-mono text-primary/80 tracking-wider">THREAT LEVEL: LOW</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:block text-xs font-mono text-muted-foreground">
              {new Date().toISOString().split('T')[0]} <span className="text-primary">::</span> UTC
            </div>
            <UserNav />
          </div>
        </header>
        {/* No overflow-hidden here: it clipped wide tables instead of letting
            them scroll, which is what made content look cut off. min-w-0 lets
            this column shrink below its content so inner scroll areas work. */}
        <main className="min-w-0 flex-1 p-4 md:p-6">
          <div className="mx-auto w-full min-w-0 max-w-[1600px]">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
