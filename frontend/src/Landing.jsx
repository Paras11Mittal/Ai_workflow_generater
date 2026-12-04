// --- BLOCK 1: Landing page imports and default hero prompt ---
import { useState } from "react";
import { BrandMarkIcon } from "./components/Icons";
import "./Landing.css";

const DEFAULT_HERO_PROMPT =
  "When a Stripe charge succeeds, if amount > 100 alert #vip-sales on Slack, otherwise log the order in Google Sheets.";

const PROOF_JSON = `{
  "nodes": [
    { "id": "1", "type": "trigger",   "app": "Stripe",        "target": "charge.succeeded" },
    { "id": "2", "type": "condition", "app": "Filter",        "rule": "amount > 100" },
    { "id": "3", "type": "action",    "app": "Slack",         "branch": "true",  "retries": 2 },
    { "id": "4", "type": "action",    "app": "Google Sheets", "branch": "false", "retries": 1 }
  ],
  "edges": [
    "1 -> 2",
    "2 -[TRUE]-> 3",
    "2 -[FALSE]-> 4"
  ]
}`;

const CAPABILITY_ROWS = [
  {
    name: "Graph validation",
    scope: "STATIC CHECKS",
    detail: "Detects cycles, orphan nodes, missing triggers, and incoming edges wired into triggers."
  },
  {
    name: "Simulated runs with retries",
    scope: "EXECUTION ENGINE",
    detail: "Walks True/False branches against a JSON payload with 0-3 configurable retry attempts."
  },
  {
    name: "Run history",
    scope: "PERSISTENCE",
    detail: "Stores per-run duration, timestamps, and step-level status logs per saved workflow."
  },
  {
    name: "AI improvement suggestions",
    scope: "GRAPH AUDIT",
    detail: "Analyzes the current graph and proposes concrete logging, alerting, or guard steps."
  },
  {
    name: "Starter templates",
    scope: "WORKBENCH",
    detail: "Pre-wired SaaS onboarding, Stripe VIP routing, and support triage graphs ready to inspect."
  }
];


// --- BLOCK 2: Hand-built schematic SVG graph for the hero ---
function HeroSchematicSvg() {
  return (
    <div className="hero-schematic-frame" aria-label="Example workflow schematic diagram">
      <div className="schematic-topbar">
        <span>SCHEMATIC PREVIEW // REV-04</span>
        <span>4 NODES · 3 EDGES</span>
      </div>
      <svg
        viewBox="0 0 540 310"
        className="hero-schematic-svg"
        role="img"
        aria-label="Trigger Stripe connects to Condition Filter, branching True to Slack and False to Google Sheets"
      >
        <defs>
          <pattern id="hero-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="#2A3036" />
          </pattern>
        </defs>

        <rect width="540" height="310" fill="#0E1012" />
        <rect width="540" height="310" fill="url(#hero-grid)" />

        {/* Connecting schematic edges */}
        <path d="M 156 155 L 204 155" stroke="#8B9199" strokeWidth="1.5" fill="none" />
        <path
          d="M 340 138 C 368 138, 362 82, 392 82"
          stroke="#5FD38D"
          strokeWidth="1.5"
          fill="none"
        />
        <path
          d="M 340 172 C 368 172, 362 228, 392 228"
          stroke="#F26B5B"
          strokeWidth="1.5"
          fill="none"
        />

        {/* Edge branch tags */}
        <rect x="348" y="88" width="38" height="16" rx="2" fill="#15181B" stroke="#5FD38D" strokeWidth="1" />
        <text x="367" y="99" textAnchor="middle" fill="#5FD38D" fontSize="9" fontFamily="JetBrains Mono, monospace">
          TRUE
        </text>

        <rect x="345" y="206" width="44" height="16" rx="2" fill="#15181B" stroke="#F26B5B" strokeWidth="1" />
        <text x="367" y="217" textAnchor="middle" fill="#F26B5B" fontSize="9" fontFamily="JetBrains Mono, monospace">
          FALSE
        </text>

        {/* Node 1: TRIGGER (Stripe) */}
        <g transform="translate(16, 110)">
          <rect width="140" height="90" rx="4" fill="#15181B" stroke="#2A3036" strokeWidth="1" />
          <rect width="3" height="90" rx="1" fill="#5FD38D" />
          <rect x="12" y="12" width="54" height="16" rx="2" fill="#1C2024" stroke="#2A3036" />
          <text x="39" y="23" textAnchor="middle" fill="#5FD38D" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="600">
            TRIGGER
          </text>
          <text x="12" y="47" fill="#E8E6E1" fontSize="13" fontFamily="Space Grotesk, sans-serif" fontWeight="600">
            Stripe
          </text>
          <text x="12" y="64" fill="#8B9199" fontSize="10" fontFamily="JetBrains Mono, monospace">
            charge.succeeded
          </text>
          <rect x="12" y="72" width="76" height="12" rx="2" fill="#1C2024" />
          <text x="16" y="81" fill="#8B9199" fontSize="8" fontFamily="JetBrains Mono, monospace">
            EVENT: WEBHOOK
          </text>
          <circle cx="140" cy="45" r="4" fill="#15181B" stroke="#5FD38D" strokeWidth="1.5" />
        </g>

        {/* Node 2: IF (Filter) */}
        <g transform="translate(204, 108)">
          <rect width="136" height="94" rx="4" fill="#15181B" stroke="#D9F24B" strokeWidth="1" />
          <rect width="3" height="94" rx="1" fill="#F2B84B" />
          <polygon points="8,14 14,20 8,26 2,20" fill="#F2B84B" />
          <rect x="20" y="12" width="28" height="16" rx="2" fill="#1C2024" stroke="#2A3036" />
          <text x="34" y="23" textAnchor="middle" fill="#F2B84B" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="600">
            IF
          </text>
          <text x="12" y="48" fill="#E8E6E1" fontSize="13" fontFamily="Space Grotesk, sans-serif" fontWeight="600">
            Filter
          </text>
          <text x="12" y="65" fill="#8B9199" fontSize="10" fontFamily="JetBrains Mono, monospace">
            amount &gt; 100
          </text>
          <rect x="12" y="74" width="84" height="12" rx="2" fill="#1C2024" />
          <text x="16" y="83" fill="#D9F24B" fontSize="8" fontFamily="JetBrains Mono, monospace">
            BRANCH: 2 PATHS
          </text>
          <circle cx="0" cy="47" r="4" fill="#15181B" stroke="#8B9199" strokeWidth="1.5" />
          <circle cx="136" cy="30" r="4" fill="#15181B" stroke="#5FD38D" strokeWidth="1.5" />
          <circle cx="136" cy="64" r="4" fill="#15181B" stroke="#F26B5B" strokeWidth="1.5" />
        </g>

        {/* Node 3: ACTION (Slack) */}
        <g transform="translate(392, 36)">
          <rect width="134" height="92" rx="4" fill="#15181B" stroke="#2A3036" strokeWidth="1" />
          <rect width="3" height="92" rx="1" fill="#8B9199" />
          <rect x="12" y="12" width="48" height="16" rx="2" fill="#1C2024" stroke="#2A3036" />
          <text x="36" y="23" textAnchor="middle" fill="#E8E6E1" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="600">
            ACTION
          </text>
          <text x="12" y="47" fill="#E8E6E1" fontSize="13" fontFamily="Space Grotesk, sans-serif" fontWeight="600">
            Slack
          </text>
          <text x="12" y="63" fill="#8B9199" fontSize="10" fontFamily="JetBrains Mono, monospace">
            Alert #vip-sales
          </text>
          <rect x="12" y="72" width="66" height="12" rx="2" fill="#1C2024" />
          <text x="16" y="81" fill="#5FD38D" fontSize="8" fontFamily="JetBrains Mono, monospace">
            RETRIES: 2
          </text>
          <circle cx="0" cy="46" r="4" fill="#15181B" stroke="#5FD38D" strokeWidth="1.5" />
        </g>

        {/* Node 4: ACTION (Google Sheets) */}
        <g transform="translate(392, 182)">
          <rect width="134" height="92" rx="4" fill="#15181B" stroke="#2A3036" strokeWidth="1" />
          <rect width="3" height="92" rx="1" fill="#8B9199" />
          <rect x="12" y="12" width="48" height="16" rx="2" fill="#1C2024" stroke="#2A3036" />
          <text x="36" y="23" textAnchor="middle" fill="#E8E6E1" fontSize="9" fontFamily="JetBrains Mono, monospace" fontWeight="600">
            ACTION
          </text>
          <text x="12" y="47" fill="#E8E6E1" fontSize="13" fontFamily="Space Grotesk, sans-serif" fontWeight="600">
            Google Sheets
          </text>
          <text x="12" y="63" fill="#8B9199" fontSize="10" fontFamily="JetBrains Mono, monospace">
            Append ledger row
          </text>
          <rect x="12" y="72" width="66" height="12" rx="2" fill="#1C2024" />
          <text x="16" y="81" fill="#8B9199" fontSize="8" fontFamily="JetBrains Mono, monospace">
            RETRIES: 1
          </text>
          <circle cx="0" cy="46" r="4" fill="#15181B" stroke="#F26B5B" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
}


// --- BLOCK 3: Landing page layout (Header, Hero, Listing, Proof, Table, Footer) ---
export default function Landing({ onOpenStudio }) {
  const [heroPrompt, setHeroPrompt] = useState(DEFAULT_HERO_PROMPT);

  function handleHeroSubmit(e) {
    e.preventDefault();
    onOpenStudio(heroPrompt.trim());
  }

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-header-inner">
          <a href="#top" className="landing-wordmark">
            <BrandMarkIcon size={18} />
            <span>WORKFLOW//REV</span>
          </a>

          <nav className="landing-nav" aria-label="Primary navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#examples">Examples</a>
            <a
              href="https://github.com/Paras11Mittal"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </nav>

          <button
            type="button"
            className="btn-accent"
            onClick={() => onOpenStudio("")}
          >
            Open Studio
          </button>
        </div>
      </header>

      <main id="top" className="landing-main">
        {/* Asymmetric left-aligned hero */}
        <section className="landing-hero">
          <div className="hero-left">
            <p className="eyebrow">PLAIN ENGLISH → EXECUTABLE GRAPH</p>
            <h1 className="hero-title">Describe it. See the logic.</h1>
            <p className="hero-subtext">
              Write an automation in plain English and inspect the exact triggers,
              conditions, branches, and retries before running it.
            </p>

            <form className="hero-prompt-form" onSubmit={handleHeroSubmit}>
              <label htmlFor="hero-prompt-input" className="mono-field-label">
                INPUT PROMPT
              </label>
              <div className="hero-input-row">
                <textarea
                  id="hero-prompt-input"
                  rows={3}
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                />
                <button type="submit" className="btn-accent hero-generate-btn">
                  Generate
                </button>
              </div>
            </form>
          </div>

          <div className="hero-right">
            <HeroSchematicSvg />
          </div>
        </section>

        {/* Numbered code-listing steps */}
        <section id="how-it-works" className="landing-section">
          <div className="section-head">
            <p className="eyebrow">01 — WORKFLOW PIPELINE</p>
            <h2>How it works</h2>
          </div>

          <div className="code-listing">
            <div className="listing-row">
              <div className="listing-gutter">01</div>
              <div className="listing-title">Describe</div>
              <div className="listing-body">
                Enter an automation sentence. Gemini extracts the starting trigger,
                conditional rules, target services, and step order into a strict schema.
              </div>
            </div>
            <div className="listing-row">
              <div className="listing-gutter">02</div>
              <div className="listing-title">Inspect the graph</div>
              <div className="listing-body">
                Review every node on the canvas, rewire True/False branches, edit
                targets or retry limits, and run static validation for cycles or orphans.
              </div>
            </div>
            <div className="listing-row">
              <div className="listing-gutter">03</div>
              <div className="listing-title">Simulate and fix</div>
              <div className="listing-body">
                Execute the graph against a test JSON payload, observe retry recovery
                and skipped paths in the console, and apply AI reliability fixes.
              </div>
            </div>
          </div>
        </section>

        {/* Side-by-side proof block */}
        <section id="examples" className="landing-section">
          <div className="section-head">
            <p className="eyebrow">02 — DISASSEMBLY PROOF</p>
            <h2>One sentence in. Deterministic graph out.</h2>
          </div>

          <div className="proof-grid">
            <div className="proof-panel">
              <div className="proof-panel-head">
                <span>prompt.txt</span>
                <span>PLAIN ENGLISH</span>
              </div>
              <p className="proof-sentence">
                &ldquo;When a Stripe payment succeeds, check if the amount is greater
                than 100. If yes, notify #vip-sales on Slack; otherwise log the standard
                order in Google Sheets.&rdquo;
              </p>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => onOpenStudio(DEFAULT_HERO_PROMPT)}
              >
                Load this prompt in Studio →
              </button>
            </div>

            <div className="proof-connector" aria-hidden="true">
              <span className="connector-line" />
              <span className="connector-tag">SCHEMA</span>
              <span className="connector-line" />
            </div>

            <div className="proof-panel">
              <div className="proof-panel-head">
                <span>graph.json</span>
                <span>VALIDATED OUTPUT</span>
              </div>
              <pre className="proof-code">{PROOF_JSON}</pre>
            </div>
          </div>
        </section>

        {/* Ruled capability table */}
        <section className="landing-section">
          <div className="section-head">
            <p className="eyebrow">03 — WORKBENCH CAPABILITIES</p>
            <h2>Built for inspecting logic</h2>
          </div>

          <div className="ruled-table" role="table" aria-label="Workbench capabilities">
            {CAPABILITY_ROWS.map((row) => (
              <div key={row.name} className="ruled-row" role="row">
                <div className="ruled-cell-scope" role="cell">{row.scope}</div>
                <div className="ruled-cell-name" role="cell">{row.name}</div>
                <div className="ruled-cell-detail" role="cell">{row.detail}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span className="footer-stack">
            React 19 · Vite · @xyflow/react · Express 5 · Gemini API
          </span>
          <div className="footer-links">
            <a href="https://github.com/Paras11Mittal" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <span>MIT License</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
