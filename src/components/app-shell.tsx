"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Compass,
  MapPin,
  BookmarkCheck,
  Calendar,
  Bell,
  User,
  Settings,
  Megaphone,
  ShieldCheck,
  Sun,
  Moon,
  Search,
  LogOut,
  Menu,
  X,
  Plus,
  Zap,
  GraduationCap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "./theme-provider";
import { useAuth } from "./auth-provider";

const PRIMARY_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/explore", label: "Explore Hackathons", icon: Compass },
  { href: "/kiit", label: "KIIT Hackathons", icon: GraduationCap },
  { href: "/near-me", label: "Near Me", icon: MapPin },
  { href: "/my-hackathons", label: "My Hackathons", icon: BookmarkCheck },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { user, unreadCount, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickQuery.trim()) {
      router.push(`/explore?q=${encodeURIComponent(quickQuery.trim())}`);
    } else {
      router.push("/explore");
    }
  };

  const navContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border)]">
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
            <Zap className="w-4 h-4 text-white" strokeWidth={2.5} />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-[15px] tracking-tight leading-none">HackTrack</span>
            <span className="text-[10px] text-[var(--fg-subtle)] font-medium mt-0.5">Discover · Track · Win</span>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--fg-subtle)] hover:bg-[var(--surface-muted)]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
          Platform
        </div>
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all border",
                active
                  ? "bg-gradient-to-r from-indigo-500/20 to-violet-500/10 text-indigo-300 dark:text-indigo-200 border-indigo-500/40 shadow-xs"
                  : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)]"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">{item.label}</span>
              {item.href === "/notifications" && unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
          );
        })}

        <div className="pt-5 px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
          Workspaces
        </div>
        <Link
          href="/organiser"
          className={cn(
            "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors",
            pathname.startsWith("/organiser")
              ? "bg-[var(--accent-soft)] text-[var(--accent)]"
              : "text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)]"
          )}
        >
          <Megaphone className="w-4 h-4 shrink-0" />
          <span className="truncate">Organiser Portal</span>
        </Link>
        {user?.role === "ADMIN" && (
          <Link
            href="/admin"
            className={cn(
              "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors",
              pathname.startsWith("/admin")
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)]"
            )}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">Admin Console</span>
          </Link>
        )}
      </nav>

      {/* Footer user card */}
      <div className="p-3 border-t border-[var(--border)]">
        {user ? (
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[var(--surface-muted)]">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold truncate">{user.name}</div>
              <div className="text-[11px] text-[var(--fg-subtle)] truncate">{user.profile?.city || user.role}</div>
            </div>
            <button
              onClick={logout}
              title="Log out"
              className="p-1.5 rounded-lg text-[var(--fg-subtle)] hover:text-rose-500 hover:bg-[var(--surface)] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Link
              href="/login"
              className="w-full py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold text-center transition-colors"
            >
              Sign in to Track
            </Link>
            <Link
              href="/signup"
              className="w-full py-2 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium text-center transition-colors"
            >
              Create free account
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 border-r border-[var(--border)] bg-[var(--surface)] z-30">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-[var(--surface)] h-full shadow-2xl z-10">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:pl-60 min-w-0">
        <header className="sticky top-0 z-20 h-14 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md px-4 lg:px-6 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 -ml-2 rounded-lg text-[var(--fg-muted)] hover:bg-[var(--surface-muted)]"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <form onSubmit={onSearchSubmit} className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search hackathons, colleges, cities, AI/ML..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[var(--surface-muted)] border border-transparent focus:border-[var(--accent)] focus:bg-[var(--surface)] text-sm outline-none transition-colors placeholder:text-[var(--fg-subtle)]"
            />
          </form>

          <div className="flex items-center gap-2 ml-auto">
            <Link
              href="/organiser"
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              List Hackathon
            </Link>
            <button
              onClick={toggleTheme}
              className="w-12 h-7 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-0.5 flex items-center transition-colors relative"
              aria-label="Toggle theme"
            >
              <span
                className={cn(
                  "w-5 h-5 rounded-full bg-[var(--surface)] shadow-xs flex items-center justify-center text-[var(--fg-muted)] transition-transform",
                  theme === "dark" ? "translate-x-5" : "translate-x-0"
                )}
              >
                {theme === "dark" ? <Sun className="w-3 h-3 text-amber-400" /> : <Moon className="w-3 h-3" />}
              </span>
            </button>
            <Link
              href="/notifications"
              className="relative w-8 h-8 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] flex items-center justify-center text-[var(--fg-muted)] transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Link>
            {user && (
              <Link
                href="/profile"
                className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-xs font-bold flex items-center justify-center shadow-xs"
                title={user.name}
              >
                {user.name.slice(0, 2).toUpperCase()}
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
