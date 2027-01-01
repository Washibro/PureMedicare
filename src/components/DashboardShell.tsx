"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Calendar,
  FileSpreadsheet,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  QrCode,
  Receipt,
  ScanLine,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Role } from "@prisma/client";

interface StaffSummary {
  name: string;
  email: string;
  role: Role;
}

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  doctorOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/scan", label: "Scan QR", icon: ScanLine },
  { href: "/dashboard/qr", label: "QR hub", icon: QrCode },
  { href: "/dashboard/appointments", label: "Appointments", icon: Calendar },
  { href: "/dashboard/leads", label: "Scalp leads", icon: Stethoscope },
  { href: "/dashboard/patients", label: "Patients", icon: Users },
  { href: "/dashboard/billing", label: "Billing", icon: Receipt },
  { href: "/dashboard/inventory", label: "Inventory", icon: Package },
  { href: "/dashboard/finance", label: "Finance", icon: BarChart3, doctorOnly: true },
  { href: "/dashboard/cms", label: "Website CMS", icon: Globe, doctorOnly: true },
  { href: "/dashboard/settings/import", label: "Data import", icon: FileSpreadsheet, doctorOnly: true },
];

export function DashboardShell({
  user,
  children,
}: {
  user: StaffSummary;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const items = NAV_ITEMS.filter((item) => !item.doctorOnly || user.role === "DOCTOR");

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[0.5rem] bg-navy text-xs font-semibold text-on-navy">
              PM
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-navy">Pure Medicare</p>
              <p className="text-[0.6875rem] text-ink-muted">Clinic dashboard</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="flex h-9 w-9 items-center justify-center rounded-[0.5rem] text-ink-secondary hover:bg-dash-bg lg:hidden"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Dashboard">
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-9 items-center gap-2.5 rounded-[0.5rem] px-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-dash-bg text-navy ring-1 ring-dash-line"
                    : "text-ink-secondary hover:bg-dash-bg/70 hover:text-navy"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? "text-primary-strong" : "text-ink-muted"}`}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-dash-line pt-4">
        <div className="px-2">
          <p className="truncate text-sm font-medium text-navy">{user.name}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="truncate text-xs text-ink-muted">{user.email}</span>
            <span className="clinical-tag text-[0.625rem]">
              {user.role === "DOCTOR" ? "Doctor" : "Staff"}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex min-h-9 w-full items-center gap-2.5 rounded-[0.5rem] px-2.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-dash-bg hover:text-danger"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-dash-bg text-ink lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-dash-line bg-surface lg:sticky lg:top-0 lg:block lg:h-[100dvh]">
        {sidebarContent}
      </aside>

      {/* Mobile header */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-dash-line bg-surface px-4 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-[0.375rem] bg-navy text-xs font-semibold text-on-navy">
            PM
          </span>
          <span className="text-sm font-semibold text-navy">Dashboard</span>
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/scan"
            className="flex h-9 items-center gap-1.5 rounded-[0.5rem] border border-dash-line bg-dash-bg px-2.5 text-xs font-medium text-navy"
          >
            <ScanLine className="h-4 w-4 text-primary-strong" strokeWidth={1.5} aria-hidden="true" />
            Scan
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            className="flex h-9 w-9 items-center justify-center rounded-[0.5rem] border border-dash-line text-navy"
          >
            <Menu className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 max-w-[85vw] border-r border-dash-line bg-surface shadow-lg">
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-navy/30"
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      ) : null}

      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[1440px]">{children}</div>
      </main>
    </div>
  );
}
