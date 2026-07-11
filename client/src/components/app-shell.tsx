"use client";

import {
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  GitCompareArrows,
  LayoutDashboard,
  Menu,
  Newspaper,
  Star,
  Wifi,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StockSearch } from "@/components/stock-search";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/reports", label: "리포트", icon: ChartNoAxesCombined },
  { href: "/news", label: "뉴스·일정", icon: Newspaper },
  { href: "/compare", label: "종목 비교", icon: GitCompareArrows },
  { href: "/watchlist", label: "관심 종목", icon: Star },
];

function NavItems({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return navigation.map((item) => {
    const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
    return (
      <Link key={item.href} href={item.href} className={cn(
        "flex h-10 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
        active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950",
        compact && "justify-center px-0",
      )}>
        <item.icon className="size-4 shrink-0" />
        {!compact && <span>{item.label}</span>}
      </Link>
    );
  });
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f6f7f8] text-zinc-950">
      <header className="sticky top-0 z-40 flex h-16 items-center border-b border-zinc-200 bg-white/95 px-4 backdrop-blur md:px-6">
        <div className="flex w-full items-center gap-4">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="메뉴 열기"><Menu className="size-5" /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-5">
              <SheetTitle className="mb-6 text-left text-xl font-bold">Pinet</SheetTitle>
              <nav className="space-y-1"><NavItems /></nav>
            </SheetContent>
          </Sheet>
          <Link href="/" className="hidden w-48 shrink-0 items-center gap-2 md:flex">
            <span className="grid size-8 place-items-center rounded-md bg-emerald-600 text-sm font-black text-white">P</span>
            <span className="text-lg font-bold">Pinet</span>
          </Link>
          <StockSearch />
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <Badge variant="outline" className="h-8 gap-1.5 rounded-md border-emerald-200 bg-emerald-50 px-2.5 text-emerald-700">
              <Wifi className="size-3.5" /> KRX 정규장
            </Badge>
            <span className="text-xs tabular-nums text-zinc-500">15:32:18</span>
          </div>
          <Tooltip>
            <TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="일정"><CalendarDays className="size-5" /></Button></TooltipTrigger>
            <TooltipContent>투자 일정</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild><Button variant="ghost" size="icon" aria-label="알림" className="relative"><Bell className="size-5" /><span className="absolute right-2 top-2 size-1.5 rounded-full bg-rose-500" /></Button></TooltipTrigger>
            <TooltipContent>알림</TooltipContent>
          </Tooltip>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-16 z-30 hidden w-56 border-r border-zinc-200 bg-white p-4 md:block">
        <nav className="space-y-1"><NavItems /></nav>
        <div className="absolute bottom-4 left-4 right-4 rounded-md border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-xs font-semibold text-zinc-700">데모 데이터</p>
          <p className="mt-1 text-xs leading-5 text-zinc-500">Spring API 연결 전 목 데이터가 표시됩니다.</p>
          <Link href="/stocks/005930" className="mt-2 flex items-center text-xs font-semibold text-emerald-700">삼성전자 보기 <ChevronRight className="size-3" /></Link>
        </div>
      </aside>

      <main className="md:pl-56">
        <div className="mx-auto w-full max-w-[1540px] px-4 py-5 md:px-7 md:py-7">{children}</div>
      </main>
    </div>
  );
}
