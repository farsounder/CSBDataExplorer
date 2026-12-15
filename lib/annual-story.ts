import { createHash } from "node:crypto";
import type { CSBPlatform } from "./types";

type Daily = { date: string; points: number };

// Only offer years whose January 1 is within the API's maximum lookback.
export const historyDays = 3650;
export function firstSummaryYear(today: string) {
  const cutoff = new Date(Date.parse(today) - historyDays * 86400000);
  const partial = cutoff.getUTCMonth() !== 0 || cutoff.getUTCDate() !== 1;
  return Math.max(2017, cutoff.getUTCFullYear() + Number(partial));
}

export function annualPoints(rows: Daily[], year: number, today: string) {
  const dailyPoints: Record<string, number> = {};
  const firstYear = firstSummaryYear(today);
  let lastYear: number | null = null;
  let points = 0;
  for (const row of rows) {
    if (row.points <= 0 || row.date >= today) continue;
    const recordedYear = Number(row.date.slice(0, 4));
    if (recordedYear < firstYear) continue;
    if (recordedYear < year) lastYear = Math.max(lastYear ?? 0, recordedYear);
    if (recordedYear !== year) continue;
    dailyPoints[row.date] = (dailyPoints[row.date] ?? 0) + row.points;
    points += row.points;
  }
  const days = Object.keys(dailyPoints).sort();
  return { days, dailyPoints, points, lastYear };
}

export function vesselName({ platform, noaa_id }: CSBPlatform) {
  const name = platform?.trim();
  if (
    !name ||
    name.toLowerCase() === noaa_id.toLowerCase() ||
    /anonymous|^anon$|unknown|unnamed|^n\/a$|[a-f0-9]{8}-[a-f0-9]{4}-/i.test(name)
  )
    return null;
  return name;
}

function spotlightName(platform: CSBPlatform) {
  const name = vesselName(platform);
  if (name) return name;
  // Some non-UUID IDs contain personal information. Don't display their prefixes.
  const id = platform.noaa_id;
  const prefix = /(?:^|-)([a-f0-9]{8})-[a-f0-9]{4}-/i.exec(id)?.[1];
  return `Anonymous (${prefix ?? createHash("sha256").update(id).digest("hex").slice(0, 8)})`;
}

export function fleetActivity(
  platforms: CSBPlatform[],
  rows: (Daily & { unique_id: string })[],
  dailyPoints: Record<string, number>
) {
  const members = new Map(platforms.map((p) => [p.noaa_id, p]));
  const remaining = { ...dailyPoints };
  const active = new Map<string, Set<string>>();
  const counts = new Map<string, number>();
  for (const { date, unique_id, points } of rows) {
    if (!members.has(unique_id) || points <= 0 || !Object.hasOwn(remaining, date)) continue;
    remaining[date] -= points;
    const ids = active.get(date) ?? new Set<string>();
    if (ids.has(unique_id)) continue;
    ids.add(unique_id);
    active.set(date, ids);
    counts.set(unique_id, (counts.get(unique_id) ?? 0) + 1);
  }
  // The directory gives one node per ID, not historical membership. Only show
  // fleet claims when the joined platform totals match the node's daily feed.
  if (Object.values(remaining).some((points) => points !== 0)) {
    return { size: 0, peak: 0, peaks: [], spotlight: [] };
  }
  const ranked = Array.from(counts).sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const spotlight = ranked.slice(0, 3).map(([platformId, days], i) => ({
    platformId,
    name: spotlightName(members.get(platformId)!),
    days,
    rank: ranked.findIndex(([, n]) => n === days) + 1,
    tied: ranked[i - 1]?.[1] === days || ranked[i + 1]?.[1] === days,
  }));
  const peak = Math.max(...Array.from(active.values(), (ids) => ids.size));
  const peaks = Array.from(active)
    .filter(([, ids]) => ids.size === peak)
    .map(([day]) => day)
    .sort();
  return { size: counts.size, peak, peaks, spotlight };
}
