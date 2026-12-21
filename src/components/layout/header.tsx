"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Settings, LogOut, History, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/api/client";

export function Header() {
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
    router.refresh();
  };

  return (
    <header className="flex h-14 items-center justify-between border-b bg-card px-4 lg:px-6">
      <div className="flex items-center gap-2">
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/parsing.png"
            alt="Finance Parser"
            width={32}
            height={32}
            className="h-8 w-8 object-contain"
          />
          <span className="font-semibold tracking-tight">
            Finance Parser
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-2">
        <a
          href="/docs"
          target="_blank"
          rel="noopener noreferrer"
          title="API Docs"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <BookOpen className="h-5 w-5" />
          <span className="hidden sm:inline">API Docs</span>
        </a>
        <Button
          variant="ghost"
          size="icon"
          aria-label="History"
          title="History"
          onClick={() => router.push("/history")}
        >
          <History className="h-5 w-5 text-muted-foreground" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Settings"
          title="Settings"
          onClick={() => router.push("/settings")}
        >
          <Settings className="h-5 w-5 text-muted-foreground" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Logout"
          title="Logout"
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5 text-muted-foreground" />
        </Button>
      </div>
    </header>
  );
}
