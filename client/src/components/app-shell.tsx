"use client";

import {
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  GitCompareArrows,
  LayoutDashboard,
  FileText,
  Menu,
  Newspaper,
  Star,
  Wifi,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StockSearch } from "@/components/stock-search";
import { useInvestorPreferences } from "@/hooks/use-investor-preferences";
import { getSystemStatus } from "@/lib/api/market";
import { formatMarketSource } from "@/lib/format";
import { cn } from "@/lib/utils";

const navigation = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/reports", label: "리포트", icon: ChartNoAxesCombined },
  { href: "/news", label: "뉴스·일정", icon: Newspaper },
  { href: "/compare", label: "종목 비교", icon: GitCompareArrows },
  { href: "/weekly-report", label: "주간 분석 PDF", icon: FileText },
  { href: "/watchlist", label: "관심 종목", icon: Star },
];

function NavItems({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return navigation.map((item) => {
    const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
    return (
      <Link key={item.href} href={item.href} className={cn(
        "interactive-surface flex h-10 items-center gap-3 rounded-md border border-transparent px-3 text-sm font-medium",
        active ? "border-[#93c5fd] bg-[#dbeeff] text-[#1359a7] shadow-[0_6px_18px_rgba(37,99,235,0.14)]" : "text-slate-600 hover:border-[#bfdbfe] hover:bg-[#edf6ff] hover:text-[#1359a7]",
        compact && "justify-center px-0",
      )}>
        <item.icon className="size-4 shrink-0" />
        {!compact && <span>{item.label}</span>}
      </Link>
    );
  });
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const statusQuery = useQuery({ queryKey: ["market-system-status"], queryFn: getSystemStatus, refetchInterval: 30_000 });
  const [now, setNow] = useState<Date | null>(null);
  const preferences = useInvestorPreferences();
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  const seoulParts = now ? new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now) : [];
  const part = (type: Intl.DateTimeFormatPartTypes) => seoulParts.find((item) => item.type === type)?.value ?? "";
  const minutes = Number(part("hour")) * 60 + Number(part("minute"));
  const weekday = part("weekday");
  const isWeekday = !["Sat", "Sun"].includes(weekday);
  const sessionLabel = !now ? "KRX 상태 확인" : !isWeekday ? "KRX 휴장" : minutes < 540 ? "KRX 개장 전" : minutes <= 930 ? "KRX 정규장" : "KRX 장 마감";
  const marketSource = statusQuery.data?.marketDataSource;
  return (
    <div className="pinet-shell min-h-screen bg-[#eef5fb] text-[#172b4d]">
      <header className="sticky top-0 z-40 flex h-16 items-center border-b border-[#cbd9e6] bg-white/95 px-4 shadow-[0_2px_14px_rgba(30,64,175,0.07)] backdrop-blur md:px-6">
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
            <span className="grid size-8 place-items-center rounded-lg bg-[#2878e5] text-sm font-black text-white shadow-[0_6px_14px_rgba(37,99,235,0.28)]">P</span>
            <span className="text-lg font-bold">Pinet</span>
          </Link>
          <StockSearch />
          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <Badge variant="outline" className="h-8 gap-1.5 rounded-md border-sky-200 bg-sky-50 px-2.5 text-sky-700">
              <Wifi className="size-3.5" /> {sessionLabel}
            </Badge>
            <span className="text-xs tabular-nums text-zinc-500">{now ? now.toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) : "--:--:--"}</span>
          </div>
          <Tooltip>
            <TooltipTrigger asChild><Button asChild variant="ghost" size="icon"><Link href="/news#calendar" aria-label="투자 일정 열기"><CalendarDays className="size-5" /></Link></Button></TooltipTrigger>
            <TooltipContent>국내·미국 핵심 일정 열기</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild><Button asChild variant="ghost" size="icon" className="relative"><Link href="/watchlist?panel=alerts" aria-label={`종목 알림 ${preferences.alerts.length}개 열기`}><Bell className="size-5" />{preferences.alerts.length > 0 && <span className="absolute right-1 top-1 min-w-3.5 rounded-full bg-rose-500 px-1 text-center text-[9px] leading-3.5 text-white">{preferences.alerts.length}</span>}</Link></Button></TooltipTrigger>
            <TooltipContent>설정한 종목 알림 {preferences.alerts.length}개</TooltipContent>
          </Tooltip>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-16 z-30 hidden w-56 border-r border-[#cbd9e6] bg-white p-4 md:block">
        <nav className="space-y-1"><NavItems /></nav>
        <div className="absolute bottom-4 left-4 right-4 rounded-lg border border-[#bfdbfe] bg-[#e6f1ff] p-3 shadow-[0_6px_18px_rgba(37,99,235,0.08)]">
          <p className="text-xs font-semibold text-[#1359a7]">{formatMarketSource(marketSource)}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">현재가·차트·리포트·뉴스를 실제 제공 원천에서 확인합니다.</p>
          <Link href="/stocks/005930" className="interactive-link mt-2 inline-flex items-center rounded text-xs font-semibold text-[#1359a7]">삼성전자 보기 <ChevronRight className="size-3" /></Link>
        </div>
      </aside>

      <main className="md:pl-56">
        <div className="mx-auto w-full max-w-[1540px] px-4 py-5 md:px-7 md:py-7">{children}</div>
      </main>
    </div>
  );
}
