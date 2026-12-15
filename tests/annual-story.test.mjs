import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(
  readFileSync(new URL("../lib/annual-story.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }
);
const { annualPoints, fleetActivity, vesselName } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("annual points include completed days only and never offer a partial or suspect year", () => {
  const rows = [
    { date: "2026-02-03", points: 500 },
    { date: "2026-02-02", points: 6 },
    { date: "2025-12-31", points: 8 },
    { date: "2026-01-01", points: 2 },
    { date: "2026-01-01", points: 3 },
  ];
  assert.deepEqual(annualPoints(rows, 2026, "2026-02-03"), {
    days: ["2026-01-01", "2026-02-02"],
    dailyPoints: { "2026-01-01": 5, "2026-02-02": 6 },
    points: 11,
    lastYear: 2025,
  });
  const old = [
    { date: "1601-01-01", points: 1 },
    { date: "2017-12-01", points: 2 },
  ];
  assert.equal(annualPoints(old, 2027, "2027-06-01").lastYear, null);
});

test("spotlight counts distinct recording days, including ties, without displaying IDs", () => {
  const id = "TEST-12345678-abcd-1234-8888-123456789012";
  const platforms = [
    { noaa_id: id, platform: "Anonymous" },
    { noaa_id: "private-user", platform: "private-user" },
    { noaa_id: "a", platform: "Boat" },
  ];
  const date = "2026-01-01";
  const rows = [
    { date, unique_id: id, points: 1 },
    { date, unique_id: id, points: 2 },
    { date, unique_id: "a", points: 7 },
    { date, unique_id: "private-user", points: 3 },
    { date, unique_id: "other-node", points: 99 },
    { date: "2026-01-02", unique_id: "a", points: 1 },
  ];
  const data = fleetActivity(platforms, rows, { [date]: 13, "2026-01-02": 1 });
  assert.equal(data.size, 3);
  assert.equal(data.peak, 3);
  assert.deepEqual(data.peaks, [date]);
  assert.deepEqual(
    data.spotlight.map((p) => [p.rank, p.days, p.tied]),
    [
      [1, 2, false],
      [2, 1, true],
      [2, 1, true],
    ]
  );
  assert.equal(data.spotlight.find((p) => p.platformId === id).name, "Anonymous (12345678)");
  assert.equal(vesselName(platforms[1]), null);
  assert.match(
    data.spotlight.find((p) => p.platformId === "private-user").name,
    /^Anonymous \([a-f0-9]{8}\)$/
  );
  // Equal annual sums aren't enough if the daily feeds disagree.
  const mismatch = fleetActivity(platforms, rows, { [date]: 12, "2026-01-02": 2 });
  assert.equal(mismatch.size, 0);
  assert.deepEqual(mismatch.spotlight, []);
});
