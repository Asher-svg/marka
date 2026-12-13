// Typed client for the Marka FastAPI backend (backend/marka/main.py).

// Set NEXT_PUBLIC_MARKA_API at build time (e.g. in Vercel's environment
// variables) to point a deployed frontend at a hosted backend.
export const API_BASE = (
  (typeof window !== "undefined" &&
    (window as unknown as { MARKA_API?: string }).MARKA_API) ||
  process.env.NEXT_PUBLIC_MARKA_API ||
  "http://127.0.0.1:8765"
).replace(/\/$/, "");

const TOKEN_KEY = "marka-token";

export function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}
export function setToken(t: string) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(API_BASE + path, { ...init, headers });
  } catch {
    // A hosted copy of the site with no grading server configured points at
    // localhost, which a visitor's browser cannot reach.
    const hosted =
      typeof location !== "undefined" &&
      !["localhost", "127.0.0.1"].includes(location.hostname) &&
      /127\.0\.0\.1|localhost/.test(API_BASE);
    throw new ApiError(
      0,
      hosted
        ? "This online preview isn't connected to a grading server yet. Run Marka on your own computer to sign in and mark scripts."
        : "Can't reach the Marka server. Start it with ./start.sh and try again.",
    );
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = (await res.json()) as { detail?: unknown };
      msg =
        typeof body.detail === "string"
          ? body.detail
          : Array.isArray(body.detail)
            ? (body.detail as { msg: string }[]).map((d) => d.msg).join(" ")
            : msg;
    } catch {}
    throw new ApiError(res.status, msg);
  }
  const type = res.headers.get("content-type") || "";
  return (type.includes("json") ? res.json() : res.blob()) as Promise<T>;
}

const json = (body: unknown) => JSON.stringify(body);

/** URL for an authenticated image (img tags can't send headers). */
export const fileUrl = (path: string | null | undefined) =>
  path ? `${API_BASE}${path}?token=${encodeURIComponent(getToken())}` : "";

export type User = { id: number; name: string; email: string };
export type System = {
  provider: string;
  model: string;
  claude_credentials: boolean;
  ocr_engine: string;
  review_threshold: number;
  samples: number;
  database: string;
};
export type Criterion = {
  id?: number;
  label: string;
  description: string;
  max: number;
};
export type Question = {
  id?: number;
  number?: number;
  prompt: string;
  reference_answer: string;
  page_hint: number | null;
  max?: number;
  criteria: Criterion[];
};
export type Progress = {
  scripts: number;
  processing: number;
  failed: number;
  answers: number;
  approved: number;
  needs_review: number;
  unreadable: number;
};
export type Assessment = {
  id: number;
  title: string;
  status: "draft" | "grading" | "released";
  course_id: number;
  course_code: string;
  course_title: string;
  released_at: string | null;
  max: number;
  questions_count: number;
  progress: Progress;
  questions?: Question[];
};
export type ScriptSummary = {
  id: number;
  candidate_no: string;
  student_name: string;
  status: "uploaded" | "processing" | "graded" | "failed";
  error: string;
  pages: number;
  readable: boolean;
  readable_confirmed: boolean;
  quality_issues: string[];
  answers: number;
  approved: number;
  needs_review: number;
  ai_total: number;
  total: number;
  min_confidence: number | null;
};
export type Score = {
  criterion_id: number;
  score: number;
  max?: number;
  label?: string;
  reason?: string;
  evidence?: string;
};
export type Evaluation = {
  provider: string;
  model: string;
  scores: Score[];
  total: number;
  transcription: string;
  summary: string;
  feedback: string;
  confidence: number;
  signals: Record<string, number>;
  flags: string[];
  needs_review: boolean;
  review_reasons: string[];
  sources: {
    chunk_id: number;
    source: string;
    page: number | null;
    score: number;
    text: string;
  }[];
};
export type Mark = {
  scores: { criterion_id: number; score: number }[];
  total: number;
  feedback: string;
  approved: boolean;
  modified_from_ai: boolean;
  approved_by: string;
  approved_at: string | null;
};
export type PageInfo = {
  id: number;
  number: number;
  width: number;
  height: number;
  quality: {
    blur?: number;
    brightness?: number;
    contrast?: number;
    skew?: number;
    perspective?: boolean;
    ok?: boolean;
    issues?: string[];
  };
  ocr_confidence: number;
  original: string;
  processed: string | null;
};
export type ScriptDetail = ScriptSummary & {
  assessment_id: number;
  page_list: PageInfo[];
  questions: (Question & {
    id: number;
    number: number;
    max: number;
    answer: {
      id: number;
      page_id: number | null;
      region: number[] | null;
      crop: string | null;
      ocr_text: string;
      evaluation: Evaluation | null;
      mark: Mark | null;
    } | null;
  })[];
};
export type Agreement = {
  answers: number;
  mae?: number;
  exact?: number;
  within_one?: number;
  pearson?: number | null;
  qwk?: number | null;
  routed_to_review?: number;
  changed_when_confident?: number | null;
  changed_when_flagged?: number | null;
};
export type Results = {
  assessment: Assessment;
  questions: { id: number; number: number; max: number }[];
  scripts: {
    id: number;
    candidate_no: string;
    student_name: string;
    question_totals: (number | null)[];
    complete: boolean;
    total: number;
    max: number;
    percent: number;
    grade: string;
    status: string;
    readable: boolean;
  }[];
  complete: number;
  stats: {
    count: number;
    mean: number;
    median: number;
    stdev: number;
    min: number;
    max: number;
    max_total: number;
  };
  distribution: Record<string, number>;
  agreement: Agreement;
  release_blockers: string[];
};
export type Material = {
  id: number;
  filename: string;
  size: number;
  chunks: number;
  created_at: string;
};
export type Course = {
  id: number;
  code: string;
  title: string;
  materials: number;
};
export type AuditEntry = {
  at: string;
  actor: string;
  action: string;
  detail: string;
};
export type StudentResult = {
  course_code: string;
  course_title: string;
  assessment: string;
  candidate_no: string;
  student_name: string;
  total: number;
  max: number;
  percent: number;
  grade: string;
  questions: {
    number: number;
    prompt: string;
    max: number;
    total: number;
    feedback: string;
    criteria: { label: string; max: number; score: number }[];
  }[];
};

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: json({ email, password }),
    }),
  me: () => request<User>("/api/me"),
  system: () => request<System>("/api/system"),
  courses: () => request<Course[]>("/api/courses"),
  createCourse: (code: string, title: string) =>
    request<Course>("/api/courses", {
      method: "POST",
      body: json({ code, title }),
    }),
  assessments: () => request<Assessment[]>("/api/assessments"),
  assessment: (id: number) => request<Assessment>(`/api/assessments/${id}`),
  createAssessment: (course_id: number, title: string) =>
    request<Assessment>("/api/assessments", {
      method: "POST",
      body: json({ course_id, title }),
    }),
  deleteAssessment: (id: number) =>
    request(`/api/assessments/${id}`, { method: "DELETE" }),
  saveRubric: (id: number, questions: Question[]) =>
    request<{
      assessment: Assessment;
      changed: number;
      reopened: number;
      regrading: number;
      release_withdrawn: boolean;
    }>(`/api/assessments/${id}/rubric`, {
      method: "PUT",
      body: json({ questions }),
    }),
  scripts: (id: number) =>
    request<ScriptSummary[]>(`/api/assessments/${id}/scripts`),
  upload: (id: number, files: File[], mode: "each" | "one", candidate = "", name = "") => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    fd.append("mode", mode);
    fd.append("candidate_no", candidate);
    fd.append("student_name", name);
    return request<ScriptSummary[]>(`/api/assessments/${id}/scripts`, {
      method: "POST",
      body: fd,
    });
  },
  script: (id: number) => request<ScriptDetail>(`/api/scripts/${id}`),
  patchScript: (
    id: number,
    body: Partial<{
      student_name: string;
      candidate_no: string;
      readable_confirmed: boolean;
    }>,
  ) =>
    request<ScriptSummary>(`/api/scripts/${id}`, {
      method: "PATCH",
      body: json(body),
    }),
  reprocess: (id: number) =>
    request(`/api/scripts/${id}/reprocess`, { method: "POST" }),
  deleteScript: (id: number) =>
    request(`/api/scripts/${id}`, { method: "DELETE" }),
  saveMark: (
    answerId: number,
    scores: { criterion_id: number; score: number }[],
    feedback: string,
    approve: boolean,
  ) =>
    request<Mark>(`/api/answers/${answerId}/mark`, {
      method: "PUT",
      body: json({ scores, feedback, approve }),
    }),
  acceptConfident: (id: number) =>
    request<{ approved: number }>(`/api/assessments/${id}/accept-confident`, {
      method: "POST",
    }),
  results: (id: number) => request<Results>(`/api/assessments/${id}/results`),
  release: (id: number) =>
    request<Results>(`/api/assessments/${id}/release`, { method: "POST" }),
  withdraw: (id: number) =>
    request<Results>(`/api/assessments/${id}/withdraw`, { method: "POST" }),
  accessCodes: (id: number) =>
    request<
      { candidate_no: string; student_name: string; access_code: string }[]
    >(`/api/assessments/${id}/access-codes`),
  audit: (id: number) => request<AuditEntry[]>(`/api/assessments/${id}/audit`),
  materials: (courseId: number) =>
    request<Material[]>(`/api/courses/${courseId}/materials`),
  uploadMaterials: (courseId: number, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    return request<Material[]>(`/api/courses/${courseId}/materials`, {
      method: "POST",
      body: fd,
    });
  },
  deleteMaterial: (id: number) =>
    request(`/api/materials/${id}`, { method: "DELETE" }),
  search: (courseId: number, q: string) =>
    request<Evaluation["sources"]>(
      `/api/courses/${courseId}/search?q=${encodeURIComponent(q)}`,
    ),
  download: async (path: string, filename: string) => {
    const blob = await request<Blob>(path);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
  studentResult: (candidate_no: string, access_code: string) =>
    request<StudentResult>("/api/student/result", {
      method: "POST",
      body: json({ candidate_no, access_code }),
    }),
  studentPdf: async (candidate_no: string, access_code: string) => {
    const blob = await request<Blob>("/api/student/result.pdf", {
      method: "POST",
      body: json({ candidate_no, access_code }),
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `result-${candidate_no}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
};
