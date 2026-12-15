"use client";

import { PartyPopper, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";

const summaryEnds = Date.parse("2027-02-01T00:00:00Z");

function subscribeToExpiry(notify: () => void) {
  let timer: number;
  function check() {
    const remaining = summaryEnds - Date.now();
    if (remaining <= 0) return notify();
    // Browser timers overflow beyond about 25 days.
    timer = window.setTimeout(check, Math.min(remaining, 86400000));
  }
  check();
  return () => window.clearTimeout(timer);
}

export default function ViewNavigation() {
  const path = usePathname();
  const isStats = path.startsWith("/stats");
  const detail = /^\/(platform|provider)\//.test(path);
  const params = new URLSearchParams(useSearchParams().toString());
  const showSummary = useSyncExternalStore(
    subscribeToExpiry,
    () => Date.now() < summaryEnds,
    () => false
  );
  params.set("summary", "2026");
  return (
    <nav aria-label="Views" className="explorer-navigation">
      <Link href="/" aria-current={!isStats ? "page" : undefined}>
        Map
      </Link>
      <Link href="/stats" aria-current={isStats ? "page" : undefined}>
        Stats
      </Link>
      {detail && showSummary && (
        <Link
          id="summary-invite"
          className="explorer-wrapped-invite"
          aria-haspopup="dialog"
          href={`${path}?${params}`}
          prefetch={false}
          scroll={false}
          replace
        >
          <PartyPopper size={22} color="#ffda77" aria-hidden="true" />
          <span>
            <small>Limited time</small>
            2026 Summary
          </span>
          <Sparkles size={16} color="#93ece3" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
