"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Download, RotateCcw, Waves } from "lucide-react";
import { toPng } from "html-to-image";
import type { AnnualStory } from "@/services/noaa-csb-api";
import { CHART_COLORS } from "@/lib/chart-colors";
import { recordingCalendar, recordingGrid } from "@/lib/recording-calendar";
import styles from "./story.module.css";

function date(day: string) {
  return new Date(day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
function dayCount(n: number) {
  return `${n} ${n === 1 ? "day" : "days"}`;
}

export default function Story({
  name,
  year,
  current,
  today,
  data,
  map,
  explorer,
}: {
  name: string;
  year: number;
  current: number;
  today: string;
  data: AnnualStory;
  map: string | null;
  explorer?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [includeMap, setIncludeMap] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const capture = useRef<HTMLDivElement>(null);
  const fleet = "size" in data ? data : null;
  const period = year === current ? `${year} year to date` : String(year);
  const { days, points } = data;
  const calendar = recordingCalendar(days);
  const active =
    days.length === 1 ? `Recording date: ${date(days[0])}` : `${days.length} days with recordings`;
  const volume = `${points.toLocaleString("en-US")} recorded soundings`;
  const percent = fleet?.total ? Number(((100 * points) / fleet.total).toFixed(2)) : 0;
  const peak = fleet && fleet.size > 1 && (
    <p>
      {fleet.peak} {fleet.peak === 1 ? "platform" : "platforms"} recorded on {date(fleet.peaks[0])}
      {fleet.peaks.length > 1
        ? ` and ${fleet.peaks.length - 1} other ${fleet.peaks.length === 2 ? "day" : "days"}, tying for the busiest day.`
        : ", your busiest day."}
    </p>
  );
  const tracks = map && (
    <figure>
      {/* The image is already composited and encoded on the server. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={map} width={1200} height={800} alt={`Tracks overlapping ${period}`} />
      <figcaption>Tracks overlapping {period} · NOAA DCDB / Esri Ocean</figcaption>
    </figure>
  );
  const grid =
    "dailyPoints" in data && days.length > 1 ? recordingGrid(data.dailyPoints, year, today) : null;
  const recordings = !grid ? (
    <div className={styles.months} aria-label="Days with recordings by month">
      {calendar.counts.map((n, i) => (
        <div key={i} className={styles.month} aria-label={`${calendar.months[i]}: ${n}`}>
          <span>{n || ""}</span>
          <i
            style={{
              height: `${(n / calendar.peak) * 72}%`,
              background: CHART_COLORS[n === calendar.peak ? 1 : 0],
            }}
          />
          {calendar.months[i].slice(0, 3)}
        </div>
      ))}
    </div>
  ) : (
    <figure>
      <div
        className={styles.grid}
        style={{ gridTemplateColumns: `auto repeat(${grid.weeks.length}, minmax(0, 1fr))` }}
      >
        <div className={styles.scale}>
          {[grid.maxPoints, grid.maxPoints / 2, 0].map((value) => (
            <span key={value}>{value.toLocaleString("en-US", { notation: "compact" })}</span>
          ))}
        </div>
        {grid.weeks.map(({ start, points }, i) => (
          <div
            key={start}
            className={styles.week}
            style={{ gridColumn: i + 2 }}
            role="img"
            aria-label={`Week of ${date(start)}: ${points.toLocaleString("en-US")} points`}
          >
            <i
              style={{ height: `${(points / grid.maxPoints) * 100}%`, background: CHART_COLORS[0] }}
            />
          </div>
        ))}
        {grid.monthStarts.map((week, i) => (
          <span key={week} style={{ gridColumn: `${week + 1} / span 4`, gridRow: 2 }}>
            {calendar.months[i].slice(0, 3)}
          </span>
        ))}
        {["Mon", "Wed", "Fri"].map((label, i) => (
          <span
            className={styles.weekday}
            key={label}
            style={{ gridColumn: 1, gridRow: 4 + i * 2 }}
          >
            {label}
          </span>
        ))}
        {grid.cells.map(({ day, week, weekday, active }) => (
          <time
            key={day}
            dateTime={day}
            data-recorded={active}
            style={{ gridColumn: week + 1, gridRow: weekday + 3 }}
          >
            <span className="sr-only">
              {day}: {active ? "recorded" : "no recordings"}
            </span>
          </time>
        ))}
      </div>
      <figcaption>
        Blue bars show points per week. Each green square marks a day with recordings.
      </figcaption>
    </figure>
  );
  async function download() {
    setSaving(true);
    setFailed(false);
    try {
      const link = document.createElement("a");
      link.href = await toPng(capture.current!, {
        pixelRatio: 3,
        skipFonts: true,
        style: { margin: "0" },
      });
      link.download = `csb-${year}-summary.png`;
      link.click();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const cards: { label: string; copy: ReactNode; visual: ReactNode }[] = [];
  if (fleet && fleet.size)
    cards.push({
      label: "Your fleet",
      copy: (
        <>
          <h2>
            <b>{fleet.size}</b> {fleet.size === 1 ? "platform" : "platforms"} recorded with you.
          </h2>
          <small>Each distinct platform ID counts once.</small>
        </>
      ),
      visual: (
        <div
          className={styles.dots}
          style={{ gridTemplateColumns: `repeat(${Math.ceil(Math.sqrt(fleet.size * 1.5))},1fr)` }}
          aria-hidden
        >
          {Array.from({ length: fleet.size }, (_, i) => (
            <i key={i} style={{ background: CHART_COLORS[0] }} />
          ))}
        </div>
      ),
    });
  if (tracks)
    cards.push({
      label: fleet ? "Fleet map" : "Your map",
      copy: (
        <>
          <h2>
            {fleet ? "Your fleet" : "Your year"} <em>on the map.</em>
          </h2>
          {peak || <p>{active}</p>}
          <small>{volume}</small>
        </>
      ),
      visual: tracks,
    });
  if (!fleet || !tracks || !fleet.size)
    cards.push({
      label: "Recording days",
      copy: (
        <>
          <h2>
            {days.length === 1 ? (
              <>
                <em>{date(days[0])}</em> was your recording day.
              </>
            ) : (
              <>
                <b>{days.length}</b> days with recordings
              </>
            )}
          </h2>
          {days.length > 1 && (
            <p>
              {calendar.peak === days.length
                ? `All in ${calendar.busiest[0]}.`
                : `${calendar.busiest.length > 1 ? "Joint busiest months" : "Busiest month"}: ${new Intl.ListFormat("en").format(calendar.busiest)} (${dayCount(calendar.peak)}${calendar.busiest.length > 1 ? " each" : ""}).`}
            </p>
          )}
          {!tracks && peak}
          {!tracks && <small>{volume} · Track map unavailable</small>}
        </>
      ),
      visual: recordings,
    });
  if (fleet?.spotlight.length)
    cards.push({
      label: "Platform spotlight",
      copy: (
        <>
          <h2>
            Platform <em>spotlight</em>
          </h2>
          <p>
            {fleet.size >= 3
              ? "Top three platforms by days with recordings."
              : "Days with recordings by platform."}
          </p>
        </>
      ),
      visual: (
        <div className={styles.ranks}>
          {fleet.spotlight.map(({ platformId, name, rank, tied, days }) => (
            <Link
              key={platformId}
              href={`/platform/${encodeURIComponent(platformId)}?timeWindowDays=365`}
            >
              <strong>#{rank}</strong>
              <span>{name}</span>
              <div className="text-right">
                {dayCount(days)}
                {tied && <small className="block">Tied</small>}
              </div>
            </Link>
          ))}
        </div>
      ),
    });
  if (explorer) cards.push({ label: "Explorer", copy: <h2>Explorer</h2>, visual: explorer });
  if (!fleet)
    cards.push({
      label: "Share image",
      copy: (
        <>
          <h2>
            Keep your <em>year.</em>
          </h2>
          <p>Download a PNG to share. Nothing is posted automatically.</p>
          {map && (
            <label>
              <input
                type="checkbox"
                checked={includeMap}
                disabled={saving}
                onChange={(e) => setIncludeMap(e.target.checked)}
              />{" "}
              Include my track map and locations
            </label>
          )}
          <button className="explorer-share-button" disabled={saving} onClick={download}>
            <Download size={17} />
            {saving ? "Saving…" : "Download image"}
          </button>
          {failed && <p role="alert">Couldn’t save the image. Try again.</p>}
        </>
      ),
      visual: (
        <div className={styles.poster} ref={capture}>
          <strong>
            {year} Summary{year === current && " · Year to date"}
          </strong>
          {includeMap ? (
            tracks
          ) : (
            <>
              <svg
                width="204"
                height="112"
                viewBox="0 0 204 112"
                role="img"
                aria-label="Boat in profile sending sound waves below the sea surface"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <g stroke="currentColor" strokeWidth="3">
                  <path d="M102 22V6m-8 6h16M59 42V31h19v11" />
                  <path d="M78 42V23h42l10 17M74 23h50" fill="currentColor" />
                </g>
                <path fill="white" d="M83 27h9v9h-9zm13 0h9v9h-9zm13 0h9l5 9h-14z" />
                <path fill="currentColor" d="M46 42h67l47-7q-7 15-21 21H53z" />
                <path stroke="white" strokeWidth="3" d="M54 48h60l35-6" />
                <path
                  stroke={CHART_COLORS[6]}
                  strokeWidth="3"
                  fill="white"
                  d="M6 56q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0"
                />
                <g stroke={CHART_COLORS[1]} strokeWidth="4">
                  <path d="M94 68q8 6 16 0" />
                  <path d="M86 76q16 13 32 0" />
                  <path d="M78 84q24 20 48 0" />
                  <path d="M70 92q32 27 64 0" />
                </g>
              </svg>
              <div>{active}</div>
            </>
          )}
          <span>
            {includeMap && (
              <>
                {active}
                <br />
              </>
            )}
            {volume}
          </span>
        </div>
      ),
    });
  const card = cards[index];
  const last = index === cards.length - 1;
  return (
    <section className={styles.story}>
      <div className={styles.top}>
        <strong>
          <Waves /> {year} Summary
        </strong>
        <span>
          {fleet ? "Trusted node" : "Platform"} · {name}
        </span>
        {year === current && <small>Year to date</small>}
      </div>
      <nav className={styles.steps} aria-label="Story cards">
        {cards.map(({ label }, i) => (
          <button
            aria-current={index === i ? "step" : undefined}
            key={label}
            onClick={() => setIndex(i)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className={styles.card} aria-live="polite">
        <div className={styles.copy}>
          <strong className="explorer-eyebrow">
            {String(index + 1).padStart(2, "0")} / {card.label}
          </strong>
          {card.copy}
        </div>
        <div className={styles.visual}>{card.visual}</div>
      </div>
      <div className={styles.bottom}>
        <button
          className="explorer-select-button"
          aria-label="Previous card"
          disabled={!index}
          onClick={() => setIndex(index - 1)}
        >
          <ArrowLeft size={18} />
        </button>
        <small>
          {percent > 0 && (
            <>
              {percent}% of CSB soundings in the available data for {period} ·{" "}
            </>
          )}
          Last recording: {data.days[data.days.length - 1]}
          <br />
          Counts are approximate and don’t account for data submitted in the territorial waters of
          non-participating countries.
        </small>
        <button className="explorer-share-button" onClick={() => setIndex(last ? 0 : index + 1)}>
          {last ? (
            <>
              Replay <RotateCcw size={17} />
            </>
          ) : (
            <>
              Next <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
