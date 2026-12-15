import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(
  readFileSync(new URL("../lib/recording-calendar.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }
);
const { recordingCalendar, recordingGrid } = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);

test("leap day counts toward joint busiest months", () => {
  const result = recordingCalendar(["2024-02-28", "2024-02-29", "2024-03-01", "2024-03-03"]);
  assert.deepEqual(result.busiest, ["February", "March"]);
  assert.equal(result.peak, 2);
});

test("weeks start Sunday and the grid stops before the current UTC day", () => {
  const { cells } = recordingGrid({ "2024-02-29": 42 }, 2024, "2024-03-01");
  assert.equal(cells.length, 60);
  assert.equal(cells[0].weekday, 1);
  assert.equal(cells[6].week, 2);
  assert.deepEqual(
    cells.filter((c) => c.active),
    [{ day: "2024-02-29", week: 9, weekday: 4, active: true }]
  );
  const full = recordingGrid({ "2028-12-31": 12 }, 2028, "2029-01-01");
  assert.equal(full.cells.length, 366);
  assert.equal(full.weeks.length, 54);
  assert.equal(full.cells[365].week, 54);
  assert.equal(full.weeks[53].points, 12);
});

test("weekly bars sum points across months, reset Sunday and exclude today", () => {
  const { weeks, monthStarts, maxPoints } = recordingGrid(
    {
      "2024-02-29": 8,
      "2024-03-01": 4,
      "2024-03-02": 1,
      "2024-03-03": 525000,
      "2024-03-04": 900000,
    },
    2024,
    "2024-03-04"
  );
  assert.equal(monthStarts[2], 9);
  assert.deepEqual(weeks[8], { start: "2024-02-25", points: 13 });
  assert.deepEqual(weeks[9], { start: "2024-03-03", points: 525000 });
  assert.equal(maxPoints, 600000);
});
