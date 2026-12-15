"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function SummaryDialog({ year, children }: { year: number; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams();
  return (
    <Dialog
      defaultOpen
      onOpenChange={(open) => {
        if (open) return;
        const params = new URLSearchParams(search.toString());
        params.delete("summary");
        router.replace(params.size ? `${path}?${params}` : path, { scroll: false });
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("summary-invite")?.focus();
        }}
        className="explorer-app block max-h-[94dvh] w-[96vw] max-w-[1080px] overflow-y-auto rounded-xl p-0"
      >
        <DialogTitle className="sr-only">{year} Summary</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function LastYearLink({ year }: { year: number }) {
  const params = new URLSearchParams(useSearchParams().toString());
  params.set("summary", String(year));
  return (
    <Link
      href={`?${params}`}
      className="explorer-share-button"
      scroll={false}
      replace
      prefetch={false}
    >
      Open the last active year, {year}
    </Link>
  );
}
