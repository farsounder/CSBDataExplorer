import { Suspense } from "react";
import { annualMap } from "@/lib/annual-map";
import { firstSummaryYear } from "@/lib/annual-story";
import { getAnnualStory } from "@/services/noaa-csb-api";
import { SummaryDialog, LastYearLink } from "./summary-dialog";
import Story from "./story";

type Selection = { kind: "platform" | "provider"; id: string; year: number };

export default function Wrapped({ kind, id, year }: Selection) {
  const today = new Date().toISOString().slice(0, 10);
  const current = Number(today.slice(0, 4));
  if (!Number.isInteger(year) || year < firstSummaryYear(today) || year > current) return null;
  return (
    <SummaryDialog year={year}>
      <Suspense
        key={year}
        fallback={
          <div role="status" className="p-12 text-center text-lg text-[#155196]">
            Putting your year on the map…
          </div>
        }
      >
        <Summary kind={kind} id={id} year={year} current={current} today={today} />
      </Suspense>
    </SummaryDialog>
  );
}

async function Summary({
  kind,
  id,
  year,
  current,
  today,
}: Selection & { current: number; today: string }) {
  const data = await getAnnualStory(kind, id, year, today).catch((error) => {
    console.error("Summary unavailable", error);
    return null;
  });
  if (!data)
    return (
      <div role="alert" className="p-12 text-center">
        Your summary is unavailable right now. Please try again later.
      </div>
    );
  if ("lastYear" in data)
    return (
      <div className="p-10 text-center">
        <h2 className="mb-3 text-2xl font-bold">
          No recordings in {year}
          {year === current ? " year to date" : ""}
        </h2>
        {data.lastYear && <LastYearLink year={data.lastYear} />}
      </div>
    );
  return (
    <Story
      name={"name" in data ? data.name || "Your vessel" : id}
      data={data}
      year={year}
      current={current}
      today={today}
      map={await annualMap(kind, id, year)}
    />
  );
}
