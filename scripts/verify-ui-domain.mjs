import assert from "node:assert/strict";
import {
  newWorkspace,
  restoreWorkspace,
  resultsCsv,
  total,
  questionTotal,
  addEntry,
  defaultRubrics,
} from "../lib/demo.ts";
const fresh = newWorkspace();
assert.equal(fresh.scripts.length, 6);
assert.equal(total(fresh.scripts[0]), 16);
assert.equal(questionTotal(fresh.scripts[0], 0), 8);
assert.deepEqual(restoreWorkspace("bad JSON"), fresh);
assert.deepEqual(restoreWorkspace(JSON.stringify({ scripts: [] })), fresh);
const invalid = newWorkspace();
invalid.scripts[0].marks[0][0] = 99;
assert.deepEqual(restoreWorkspace(JSON.stringify(invalid)), fresh);
const pending = newWorkspace();
pending.released = true;
assert.equal(restoreWorkspace(JSON.stringify(pending)).released, false);
const allApproved = newWorkspace();
allApproved.scripts.forEach((s) => (s.approved = [true, true]));
allApproved.released = true;
assert.equal(
  restoreWorkspace(JSON.stringify(allApproved)).released,
  false,
  "Unreadable scans cannot restore as released",
);
allApproved.readable = ["028"];
allApproved.appeal = "Please explain the last step.";
allApproved.rubrics[1][1] = "Simplify completely to F = C.";
assert.deepEqual(
  restoreWorkspace(JSON.stringify(allApproved)),
  allApproved,
  "Approval, release, rubric and appeal all survive refresh",
);
const old = {
  scripts: fresh.scripts,
  released: false,
  logs: [{ time: "12:30", text: "Legacy decision" }],
};
assert.equal(
  restoreWorkspace(JSON.stringify(old)).logs[0].text,
  "Legacy decision",
);
assert.deepEqual(restoreWorkspace(JSON.stringify(old)).rubrics, defaultRubrics);
assert.notDeepEqual(defaultRubrics[0], defaultRubrics[1]);
const logged = addEntry(fresh, "Candidate 021 approved");
assert.equal(logged.logs[0].text, "Candidate 021 approved");
assert.equal(fresh.logs.length, 0);
const csv = resultsCsv(allApproved);
assert.equal(csv.split("\r\n").length, 7);
assert.ok(csv.includes('"021","Ayesha Khan",8,8,16,20,"Released"'));
assert.ok(resultsCsv(fresh).includes("Draft - pending review"));
const named = newWorkspace();
named.scripts[0].name = 'Ayesha "A", Khan';
assert.ok(resultsCsv(named).includes('"Ayesha ""A"", Khan"'));
console.log(
  "PASS: 15 domain checks for saved-state validation, release gating, legacy migration, separate rubrics, totals, audit history and CSV escaping.",
);
