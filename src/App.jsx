import React, { useEffect, useRef, useState } from "react";
import { api, USING_MOCK } from "./api.js";

const STAGES = [
  { key: "upload", label: "Upload", color: "--stage-upload", soft: "--stage-upload-soft" },
  { key: "languages", label: "Languages", color: "--stage-languages", soft: "--stage-languages-soft" },
  { key: "approve", label: "Approve", color: "--stage-approve", soft: "--stage-approve-soft" },
  { key: "results", label: "Results", color: "--stage-results", soft: "--stage-results-soft" },
];

const SAMPLE_HTML = `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  <title>International Compliance Policy</title>
</head>
<body>
  <h1>Welcome to Our Global Policy</h1>
  <p>This document explains our commitment to serving customers worldwide.</p>
</body>
</html>`;

export default function App() {
  const [stageIndex, setStageIndex] = useState(0);
  const [sourceHtml, setSourceHtml] = useState(SAMPLE_HTML);
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState(null);

  const [languages, setLanguages] = useState([]);
  const [selected, setSelected] = useState(new Set());

  const [job, setJob] = useState(null); // { job_id, status, language_count }
  const [progress, setProgress] = useState({ total: 0, completed: 0, failed: 0 });
  const [results, setResults] = useState(null);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState(null);

  const pollRef = useRef(null);

  useEffect(() => {
    api.listLanguages().then((r) => setLanguages(r.languages));
  }, []);

  useEffect(() => {
    return () => clearInterval(pollRef.current);
  }, []);

  const currentStage = STAGES[stageIndex];

  function stageStatus(i) {
    if (i < stageIndex) return "complete";
    if (i === stageIndex) return "active";
    return "upcoming";
  }

  function handleFile(file) {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => setSourceHtml(e.target.result);
    reader.readAsText(file);
  }

  function toggleLanguage(code) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === languages.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(languages.map((l) => l.code)));
    }
  }

  async function goToApproval() {
    setError(null);
    try {
      const codes = Array.from(selected);
      const res = await api.createJob(sourceHtml, codes);
      setJob(res);
      setStageIndex(2);
    } catch (e) {
      setError(e.message);
    }
  }

  async function approve() {
    setError(null);
    setApproving(true);
    try {
      await api.approveJob(job.job_id);
      setStageIndex(3);
      setJob((j) => ({ ...j, status: "processing" }));
      pollRef.current = setInterval(async () => {
        const s = await api.getStatus(job.job_id);
        setProgress(s.progress);
        if (s.status === "completed" || s.status === "failed") {
          clearInterval(pollRef.current);
          const r = await api.getResults(job.job_id);
          setResults(r);
        }
      }, 800);
    } catch (e) {
      setError(e.message);
    } finally {
      setApproving(false);
    }
  }

  function startOver() {
    clearInterval(pollRef.current);
    setStageIndex(0);
    setJob(null);
    setResults(null);
    setSelected(new Set());
    setProgress({ total: 0, completed: 0, failed: 0 });
    setError(null);
  }

  return (
    <div className="app-shell">
      {USING_MOCK && (
        <div className="mode-banner">
          Demo mode — no backend connected. Set VITE_API_BASE_URL to use the real API.
        </div>
      )}

      <header className="app-header">
        <p className="eyebrow">Axiom Net Zero · Global Doc Pipeline</p>
        <h1>One document, every language.</h1>
      </header>

      <div className="app-body">
        <nav className="stage-rail">
          {STAGES.map((s, i) => {
            const status = stageStatus(i);
            const reachable = i <= stageIndex;
            return (
              <React.Fragment key={s.key}>
                <div
                  className={`stage-node ${status} ${reachable ? "clickable" : ""}`}
                  style={{ "--stage-color": `var(${s.color})`, "--stage-color-soft": `var(${s.soft})` }}
                  role={reachable ? "button" : undefined}
                  tabIndex={reachable ? 0 : -1}
                  aria-current={status === "active" ? "step" : undefined}
                  aria-disabled={!reachable}
                  onClick={() => reachable && setStageIndex(i)}
                  onKeyDown={(e) => {
                    if (reachable && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setStageIndex(i);
                    }
                  }}
                >
                  <span className="dot" />
                  <span className="label">{s.label}</span>
                </div>
                {i < STAGES.length - 1 && <div className="stage-connector" />}
              </React.Fragment>
            );
          })}

          {job && (
            <div className="job-badge">
              Job ID
              <span className="id">{job.job_id}</span>
            </div>
          )}
        </nav>

        <main
          className="stage-panel"
          style={{
            "--stage-color": `var(${currentStage.color})`,
            "--stage-color-soft": `var(${currentStage.soft})`,
          }}
        >
          {error && (
            <div className="cost-note" style={{ borderLeftColor: "var(--danger)", background: "var(--danger-soft)", marginBottom: 20 }}>
              {error}
            </div>
          )}

          <div className="stage-content" key={stageIndex}>
            {stageIndex === 0 && (
              <UploadStage
                sourceHtml={sourceHtml}
                setSourceHtml={setSourceHtml}
                fileName={fileName}
                dragOver={dragOver}
                setDragOver={setDragOver}
                onFile={handleFile}
                onNext={() => setStageIndex(1)}
              />
            )}

            {stageIndex === 1 && (
              <LanguagesStage
                languages={languages}
                selected={selected}
                onToggle={toggleLanguage}
                onToggleAll={toggleAll}
                onBack={() => setStageIndex(0)}
                onNext={goToApproval}
              />
            )}

            {stageIndex === 2 && job && (
              <ApprovalStage
                job={job}
                approving={approving}
                onApprove={approve}
                onBack={() => setStageIndex(1)}
              />
            )}

            {stageIndex === 3 && (
              <ResultsStage
                job={job}
                progress={progress}
                results={results}
                onStartOver={startOver}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function UploadStage({ sourceHtml, setSourceHtml, fileName, dragOver, setDragOver, onFile, onNext }) {
  return (
    <>
      <div className="stage-heading">
        <span className="stage-chip">Stage 1</span>
      </div>
      <h2>Upload your source document</h2>
      <p className="stage-sub">
        HTML only for now — the fluid, logical-property markup the pipeline needs
        to survive translation into right-to-left scripts and longer languages.
      </p>

      <div
        className={`dropzone ${dragOver ? "drag-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFile(e.dataTransfer.files[0]);
        }}
      >
        <p>Drag an .html file here, or</p>
        <label className="btn btn-ghost" style={{ display: "inline-block" }}>
          Choose file
          <input
            type="file"
            accept=".html,.htm"
            onChange={(e) => onFile(e.target.files[0])}
          />
        </label>
        {fileName && <div className="upload-filename">{fileName}</div>}
      </div>

      <label className="field-label" htmlFor="html-editor">
        Or paste / edit the HTML directly
      </label>
      <textarea
        id="html-editor"
        className="html-editor"
        value={sourceHtml}
        onChange={(e) => setSourceHtml(e.target.value)}
        spellCheck={false}
      />

      <div className="btn-row">
        <button className="btn btn-stage" onClick={onNext} disabled={!sourceHtml.trim()}>
          Continue to languages
        </button>
      </div>
    </>
  );
}

function LanguagesStage({ languages, selected, onToggle, onToggleAll, onBack, onNext }) {
  const allSelected = languages.length > 0 && selected.size === languages.length;

  return (
    <>
      <div className="stage-heading">
        <span className="stage-chip">Stage 2</span>
      </div>
      <h2>Choose target languages</h2>
      <p className="stage-sub">
        This step is free — no translation calls happen until the job is approved
        on the next screen.
      </p>

      <div className="select-all-row">
        <label>
          <input type="checkbox" checked={allSelected} onChange={onToggleAll} />
          Select all {languages.length} languages
        </label>
        <span className="count-pill">{selected.size} selected</span>
      </div>

      <div className="language-grid">
        {languages.map((lang) => (
          <label className="language-check" key={lang.code}>
            <input
              type="checkbox"
              checked={selected.has(lang.code)}
              onChange={() => onToggle(lang.code)}
            />
            {lang.name}
            <span className="dir-tag">{lang.direction}</span>
          </label>
        ))}
      </div>

      <div className="btn-row">
        <button className="btn btn-ghost" onClick={onBack}>
          Back
        </button>
        <button className="btn btn-stage" onClick={onNext} disabled={selected.size === 0}>
          Continue to approval
        </button>
      </div>
    </>
  );
}

function ApprovalStage({ job, approving, onApprove, onBack }) {
  const [justViewed] = useState(true);

  return (
    <>
      <div className="stage-heading">
        <span className="stage-chip">Stage 3</span>
      </div>
      <h2>Review before this runs</h2>
      <p className="stage-sub">
        Approving is the step that actually costs money — it starts the translate
        and render batch for every language selected below.
      </p>

      <div className="approval-summary">
        <dl>
          <dt>Job ID</dt>
          <dd>{job.job_id}</dd>
          <dt>Languages</dt>
          <dd>{job.language_count}</dd>
          <dt>Status</dt>
          <dd>{job.status}</dd>
        </dl>
      </div>

      <div className="cost-note">
        This will make {job.language_count} translation API {job.language_count === 1 ? "call" : "calls"} and
        render {job.language_count} PDFs. Nothing has been sent yet.
      </div>

      <div className="btn-row">
        <button className="btn btn-ghost" onClick={onBack} disabled={approving}>
          Back
        </button>
        <button className="btn btn-stage" onClick={onApprove} disabled={approving}>
          {approving ? "Starting…" : `Approve & run ${job.language_count} languages`}
        </button>
      </div>
    </>
  );
}

function ResultsStage({ job, progress, results, onStartOver }) {
  const done = Boolean(results);
  const pct = progress.total
    ? Math.round(((progress.completed + progress.failed) / progress.total) * 100)
    : 0;

  return (
    <>
      <div className="stage-heading">
        <span className="stage-chip">Stage 4</span>
      </div>
      <h2>{done ? "Batch complete" : "Translating & rendering"}</h2>
      <p className="stage-sub">
        {done
          ? "Every finished language below rendered cleanly — no missing glyphs, correct reading direction."
          : "Running one language at a time. This screen updates automatically."}
      </p>

      {!done && (
        <>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="progress-label">
            {progress.completed} of {progress.total} complete
            {progress.failed > 0 && ` · ${progress.failed} failed`}
          </div>
        </>
      )}

      {done && (
        <>
          <div className="results-grid">
            {results.results.map((r) => (
              <div className="specimen-card" key={r.language_code} dir={r.direction}>
                <div className="specimen-word">{r.sample || r.language_name}</div>
                <div className="specimen-meta">
                  <span>{r.language_name}</span>
                  <span className="code">{r.language_code}</span>
                </div>
                <a className="specimen-download" href={r.download_url}>
                  Download PDF ↓
                </a>
              </div>
            ))}
          </div>

          {results.failures.length > 0 && (
            <div className="failure-list">
              <h3>{results.failures.length} language(s) failed</h3>
              <ul>
                {results.failures.map((f) => (
                  <li key={f.language_code}>
                    {f.language_code}: {f.error}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="btn-row">
            <button className="btn btn-ghost" onClick={onStartOver}>
              Start a new job
            </button>
          </div>
        </>
      )}
    </>
  );
}
