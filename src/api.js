// API client for the translation pipeline backend (see API_CONTRACT.md).
//
// Set VITE_API_BASE_URL to point at the real backend once it's deployed
// (e.g. https://your-app.up.railway.app). Until then, this falls back to
// an in-browser mock so the front-end can be demoed on Netlify tonight
// with no backend running at all.

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";
export const USING_MOCK = !API_BASE;

// A representative subset shown in mock mode; the real backend's
// /languages endpoint returns the full list from pipeline_core.py.
const MOCK_LANGUAGES = [
  { code: "fr", name: "French", direction: "ltr", sample: "Bonjour" },
  { code: "de", name: "German", direction: "ltr", sample: "Hallo" },
  { code: "es", name: "Spanish", direction: "ltr", sample: "Hola" },
  { code: "ar", name: "Arabic", direction: "rtl", sample: "مرحبا" },
  { code: "he", name: "Hebrew", direction: "rtl", sample: "שלום" },
  { code: "hi", name: "Hindi", direction: "ltr", sample: "नमस्ते" },
  { code: "ja", name: "Japanese", direction: "ltr", sample: "こんにちは" },
  { code: "ko", name: "Korean", direction: "ltr", sample: "안녕하세요" },
  { code: "zh-CN", name: "Chinese (Simplified)", direction: "ltr", sample: "你好" },
  { code: "th", name: "Thai", direction: "ltr", sample: "สวัสดี" },
  { code: "sw", name: "Swahili", direction: "ltr", sample: "Habari" },
  { code: "ru", name: "Russian", direction: "ltr", sample: "Привет" },
];

async function realFetch(path, options) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return body;
}

// ---- Mock backend --------------------------------------------------
const mockJobs = new Map();
let mockJobCounter = 0;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const mockApi = {
  async listLanguages() {
    await delay(200);
    return { languages: MOCK_LANGUAGES };
  },

  async createJob(sourceHtml, languages) {
    await delay(250);
    if (!sourceHtml.trim()) throw new Error("source_html is required");

    const resolved =
      languages[0] === "all"
        ? MOCK_LANGUAGES.map((l) => l.code)
        : languages;

    const unknown = resolved.filter(
      (code) => !MOCK_LANGUAGES.some((l) => l.code === code)
    );
    if (unknown.length) {
      throw new Error(`Unsupported language code(s): ${unknown.join(", ")}`);
    }

    mockJobCounter += 1;
    const jobId = `job_mock${String(mockJobCounter).padStart(4, "0")}`;
    mockJobs.set(jobId, {
      job_id: jobId,
      status: "pending_approval",
      languages: resolved,
      completed: [],
      failures: [],
    });

    return {
      job_id: jobId,
      status: "pending_approval",
      language_count: resolved.length,
      created_at: new Date().toISOString(),
    };
  },

  async approveJob(jobId) {
    await delay(200);
    const job = mockJobs.get(jobId);
    if (!job) throw new Error("job not found");
    if (job.status !== "pending_approval") {
      throw new Error(`job is '${job.status}', not pending_approval`);
    }
    job.status = "processing";

    // Simulate the background translate-and-render loop finishing
    // languages one at a time, so the progress bar has something real
    // to show.
    (async () => {
      for (const code of job.languages) {
        await delay(500 + Math.random() * 500);
        job.completed.push(code);
      }
      job.status = "completed";
    })();

    return { job_id: jobId, status: "processing" };
  },

  async getStatus(jobId) {
    await delay(150);
    const job = mockJobs.get(jobId);
    if (!job) throw new Error("job not found");
    return {
      job_id: jobId,
      status: job.status,
      progress: {
        total: job.languages.length,
        completed: job.completed.length,
        failed: job.failures.length,
      },
    };
  },

  async getResults(jobId) {
    await delay(150);
    const job = mockJobs.get(jobId);
    if (!job) throw new Error("job not found");
    if (job.status !== "completed" && job.status !== "failed") {
      throw new Error(`job is still '${job.status}'`);
    }
    return {
      job_id: jobId,
      status: job.status,
      results: job.completed.map((code) => {
        const lang = MOCK_LANGUAGES.find((l) => l.code === code);
        return {
          language_code: code,
          language_name: lang?.name || code,
          direction: lang?.direction || "ltr",
          sample: lang?.sample || "",
          download_url: "#mock-download",
        };
      }),
      failures: job.failures,
    };
  },
};

// ---- Public API (same shape whether mock or real) -------------------
export const api = {
  listLanguages: () =>
    USING_MOCK ? mockApi.listLanguages() : realFetch("/languages"),

  createJob: (sourceHtml, languages) =>
    USING_MOCK
      ? mockApi.createJob(sourceHtml, languages)
      : realFetch("/jobs", {
          method: "POST",
          body: JSON.stringify({ source_html: sourceHtml, languages }),
        }),

  approveJob: (jobId) =>
    USING_MOCK
      ? mockApi.approveJob(jobId)
      : realFetch(`/jobs/${jobId}/approve`, { method: "POST" }),

  getStatus: (jobId) =>
    USING_MOCK ? mockApi.getStatus(jobId) : realFetch(`/jobs/${jobId}/status`),

  getResults: (jobId) =>
    USING_MOCK ? mockApi.getResults(jobId) : realFetch(`/jobs/${jobId}/results`),
};
