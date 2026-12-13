export type View =
  | "landing"
  | "overview"
  | "review"
  | "intake"
  | "assessments"
  | "rubrics"
  | "results"
  | "materials"
  | "research"
  | "student";
export type Script = {
  id: string;
  name: string;
  marks: number[][];
  approved: boolean[];
  flag: string;
  note: string;
  quality: boolean;
};
export type Log = { time: string; text: string };
export type Attachment = { name: string; size: number; kind: string };
export type Workspace = {
  scripts: Script[];
  released: boolean;
  logs: Log[];
  rubrics: string[][];
  readable: string[];
  files: Attachment[];
  materials: Attachment[];
  appeal: string;
  course: string;
};
export const criteria = [
  ["Boolean expression", "Truth table", "Gate diagram"],
  ["Grouping method", "Simplified expression", "Working and notation"],
];
export const maximums = [3, 4, 3];
export const seed: Script[] = [
  {
    id: "021",
    name: "Ayesha Khan",
    marks: [
      [2, 4, 2],
      [3, 3, 2],
    ],
    approved: [false, true],
    flag: "Check the output inversion",
    note: "Your truth table is correct. Recheck the output inversion in the gate diagram.",
    quality: true,
  },
  {
    id: "028",
    name: "Hamza Ali",
    marks: [
      [3, 3, 2],
      [2, 4, 3],
    ],
    approved: [false, true],
    flag: "Low-contrast scan",
    note: "A clear method. Check the last row of the truth table.",
    quality: false,
  },
  {
    id: "034",
    name: "Sara Ahmed",
    marks: [
      [2, 3, 2],
      [3, 4, 3],
    ],
    approved: [false, true],
    flag: "Confirm partial credit",
    note: "Good reasoning. Show the inversion step explicitly.",
    quality: true,
  },
  {
    id: "041",
    name: "Bilal Hassan",
    marks: [
      [3, 4, 3],
      [3, 3, 3],
    ],
    approved: [true, true],
    flag: "Reviewed",
    note: "Clear and well-structured work.",
    quality: true,
  },
  {
    id: "052",
    name: "Noor Fatima",
    marks: [
      [3, 4, 2],
      [3, 4, 2],
    ],
    approved: [true, true],
    flag: "Reviewed",
    note: "Strong understanding. Label the final gate.",
    quality: true,
  },
  {
    id: "063",
    name: "Zain Malik",
    marks: [
      [2, 3, 2],
      [2, 3, 2],
    ],
    approved: [true, true],
    flag: "Reviewed",
    note: "Revisit the simplification rules before the next assessment.",
    quality: true,
  },
];
export const defaultRubrics = [
  [
    "Include the output inversion in the Boolean expression.",
    "Give all four input combinations and their correct outputs.",
    "Show the gate shape, labelled connections and inversion bubble.",
  ],
  [
    "Identify valid adjacent groups on the Karnaugh map.",
    "Reduce the expression correctly from the selected groups.",
    "Show the intermediate steps and use consistent notation.",
  ],
];
export const newWorkspace = (): Workspace => ({
  scripts: structuredClone(seed),
  released: false,
  logs: [],
  rubrics: structuredClone(defaultRubrics),
  readable: [],
  files: [],
  materials: [],
  appeal: "",
  course: "Digital Logic Design",
});
export const total = (s: Script) => s.marks.flat().reduce((a, b) => a + b, 0);
export const questionTotal = (s: Script, q: number) =>
  s.marks[q].reduce((a, b) => a + b, 0);
export const views: View[] = [
  "landing",
  "overview",
  "review",
  "intake",
  "assessments",
  "rubrics",
  "results",
  "materials",
  "research",
  "student",
];
export const labels: Record<View, string> = {
  landing: "Home",
  overview: "Overview",
  review: "Review desk",
  intake: "Scan intake",
  assessments: "Assessments",
  rubrics: "Marking rubric",
  results: "Results",
  materials: "Course materials",
  research: "About the project",
  student: "Student feedback",
};
// Treat saved browser data as untrusted: a malformed entry must never break a review.
export function restoreWorkspace(raw: string | null): Workspace {
  const fresh = newWorkspace();
  if (!raw) return fresh;
  try {
    const value = JSON.parse(raw);
    const valid =
      Array.isArray(value.scripts) &&
      value.scripts.length === seed.length &&
      value.scripts.every(
        (s: Script, i: number) =>
          s.id === seed[i].id &&
          typeof s.note === "string" &&
          Array.isArray(s.approved) &&
          s.approved.length === 2 &&
          s.approved.every((x) => typeof x === "boolean") &&
          Array.isArray(s.marks) &&
          s.marks.length === 2 &&
          s.marks.every(
            (q) =>
              Array.isArray(q) &&
              q.length === 3 &&
              q.every(
                (n, j) => Number.isInteger(n) && n >= 0 && n <= maximums[j],
              ),
          ),
      );
    if (!valid) return fresh;
    fresh.scripts = value.scripts.map((s: Script, i: number) => ({
      ...seed[i],
      marks: s.marks,
      approved: s.approved,
      note: s.note,
    }));
    fresh.released =
      value.released === true &&
      fresh.scripts.every((s) => s.approved.every(Boolean));
    fresh.logs = Array.isArray(value.logs)
      ? value.logs
          .filter(
            (l: Log) =>
              typeof l?.time === "string" && typeof l?.text === "string",
          )
          .slice(0, 250)
      : [];
    if (
      Array.isArray(value.rubrics) &&
      value.rubrics.length === 2 &&
      value.rubrics.every(
        (q: unknown[]) =>
          Array.isArray(q) &&
          q.length === 3 &&
          q.every((v) => typeof v === "string" && v.trim().length > 0),
      )
    )
      fresh.rubrics = value.rubrics;
    fresh.readable = Array.isArray(value.readable)
      ? value.readable.filter((id: string) => seed.some((s) => s.id === id))
      : [];
    for (const key of ["files", "materials"] as const)
      fresh[key] = Array.isArray(value[key])
        ? value[key]
            .filter(
              (f: Attachment) =>
                typeof f?.name === "string" &&
                Number.isFinite(f.size) &&
                f.size >= 0 &&
                typeof f.kind === "string",
            )
            .slice(0, 50)
        : [];
    fresh.appeal =
      typeof value.appeal === "string" ? value.appeal.slice(0, 2000) : "";
    fresh.course =
      typeof value.course === "string" && value.course.trim()
        ? value.course.slice(0, 80)
        : fresh.course;
    fresh.released =
      fresh.released &&
      fresh.scripts.every((s) => s.quality || fresh.readable.includes(s.id));
    return fresh;
  } catch {
    return fresh;
  }
}
export function addEntry(state: Workspace, text: string): Workspace {
  return {
    ...state,
    logs: [{ time: new Date().toISOString(), text }, ...state.logs].slice(
      0,
      250,
    ),
  };
}
export function formatTime(time: string) {
  const date = new Date(time);
  return Number.isNaN(date.getTime())
    ? time
    : date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
}
export function resultsCsv(state: Workspace) {
  const cell = (s: string) => `"${s.replaceAll('"', '""')}"`;
  return [
    "Candidate ID,Student,Question 1,Question 2,Total,Maximum,Status",
    ...state.scripts.map((s) =>
      [
        cell(s.id),
        cell(s.name),
        questionTotal(s, 0),
        questionTotal(s, 1),
        total(s),
        20,
        cell(
          state.released
            ? "Released"
            : s.approved.every(Boolean)
              ? "Approved - unreleased"
              : "Draft - pending review",
        ),
      ].join(","),
    ),
  ].join("\r\n");
}
