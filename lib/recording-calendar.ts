// The annual endpoint returns one row per recording date in ascending order.
export function recordingCalendar(days: string[]) {
  const counts = Array<number>(12).fill(0);
  days.forEach((day) => {
    counts[Number(day.slice(5, 7)) - 1]++;
  });
  const peak = Math.max(...counts);
  const months = counts.map((_, i) =>
    new Date(Date.UTC(2000, i, 1)).toLocaleString("en-US", { month: "long", timeZone: "UTC" })
  );
  return {
    counts,
    months,
    peak,
    busiest: months.filter((_, i) => counts[i] === peak),
  };
}

export function recordingGrid(dailyPoints: Record<string, number>, year: number, until: string) {
  const start = Date.UTC(year, 0, 1);
  const length = (Date.UTC(year + 1, 0, 1) - start) / 86400000;
  const monthStarts: number[] = [];
  const weeks: { start: string; points: number }[] = [];
  const cells = Array.from({ length }, (_, i) => {
    const date = new Date(start + i * 86400000);
    const day = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    if (i === 0 || weekday === 0) weeks.push({ start: day, points: 0 });
    const week = weeks.length;
    if (date.getUTCDate() === 1) monthStarts.push(week);
    const points = day < until ? dailyPoints[day] ?? 0 : 0;
    weeks[week - 1].points += points;
    return { day, week, weekday, active: points > 0 };
  });
  const peak = Math.max(...weeks.map((week) => week.points));
  const step = 10 ** Math.floor(Math.log10(Math.max(1, peak / 2)));
  const maxPoints = Math.ceil(peak / (2 * step)) * 2 * step;
  return { weeks, monthStarts, maxPoints, cells: cells.filter(({ day }) => day < until) };
}
