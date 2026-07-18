/**
 * ============================================================
 *  FOCUSFLOW - Productivity Timer & Task Analytics App
 * ============================================================
 *
 *  PURPOSE:
 *    FocusFlow combines a Pomodoro-style focus timer, a task
 *    manager, and a session analytics dashboard so users can
 *    plan work, stay focused, and track productivity trends
 *    — all in one place.
 *
 *  AI TEAM:
 *    Employee 1 (UX Architect)     - App shell, navigation, layout, onboarding
 *    Employee 2 (Core Engineer)    - Timer engine, task CRUD, data persistence
 *    Employee 3 (Data Viz Lead)    - Analytics charts, session history, stats
 *
 *  HOW TO USE:
 *    1. Add tasks you want to accomplish in the Tasks panel.
 *    2. Select a task, then start the Focus Timer.
 *    3. Work until the timer rings. Take the suggested break.
 *    4. After sessions, review your Analytics to see trends.
 *
 * ============================================================
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";

/* ============================================================
 *  SECTION 1 — CONSTANTS & UTILITIES
 *  (Employee 2: Core Engineer)
 *  Centralised config so every module shares the same defaults.
 * ============================================================ */

/** Default durations in seconds */
const DEFAULTS = {
  FOCUS: 25 * 60,      // 25-minute focus session
  SHORT_BREAK: 5 * 60, // 5-minute short break
  LONG_BREAK: 15 * 60, // 15-minute long break after 4 sessions
  SESSIONS_BEFORE_LONG: 4,
};

/**
 * Pads a number to two digits for the timer display.
 * @param {number} n - The number to pad.
 * @returns {string} Zero-padded string.
 */
const pad = (n) => String(n).padStart(2, "0");

/**
 * Formats seconds into MM:SS display string.
 * @param {number} s - Total seconds remaining.
 * @returns {string} Formatted time string.
 */
const fmtTime = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

/**
 * Generates a short unique ID for tasks and sessions.
 * @returns {string} A pseudo-random ID string.
 */
const uid = () => Math.random().toString(36).slice(2, 10);

/**
 * Returns today's date as YYYY-MM-DD for grouping sessions.
 * @returns {string} ISO date string (date only).
 */
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Returns a human-readable day label (Mon, Tue, ...) from an ISO date.
 * @param {string} iso - ISO date string.
 * @returns {string} Short weekday name.
 */
const dayLabel = (iso) =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });

/* ============================================================
 *  SECTION 2 — STORAGE HELPERS
 *  (Employee 2: Core Engineer)
 *  Uses the persistent storage API so data survives sessions.
 * ============================================================ */

/**
 * Loads a value from persistent storage, returning fallback on failure.
 * @param {string} key - Storage key.
 * @param {*} fallback - Default value if key not found.
 * @returns {Promise<*>} Parsed value or fallback.
 */
const load = async (key, fallback) => {
  try {
    const r = await window.storage.get(key);
    return r ? JSON.parse(r.value) : fallback;
  } catch {
    return fallback;
  }
};

/**
 * Saves a value to persistent storage under the given key.
 * @param {string} key - Storage key.
 * @param {*} val - Value to serialize and store.
 */
const save = async (key, val) => {
  try {
    await window.storage.set(key, JSON.stringify(val));
  } catch (e) {
    console.error("Storage save error:", e);
  }
};

/* ============================================================
 *  SECTION 3 — SOUND UTILITY
 *  (Employee 2: Core Engineer)
 *  Plays a gentle chime when a timer session completes.
 * ============================================================ */

/**
 * Plays a short synthesised chime via the Web Audio API.
 * Falls back silently if AudioContext is unavailable.
 */
const playChime = () => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Two-note chime: root and fifth
    [440, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.25, ctx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.15);
      osc.stop(ctx.currentTime + i * 0.15 + 0.6);
    });
  } catch {
    /* silent fallback */
  }
};

/* ============================================================
 *  SECTION 4 — MAIN APP COMPONENT
 *  (Employee 1: UX Architect — shell, layout, navigation)
 *  (Employee 2: Core Engineer — state, timer, task logic)
 *  (Employee 3: Data Viz Lead — analytics panel)
 * ============================================================ */

export default function FocusFlow() {
  /* ----------------------------------------------------------
   *  4a. APPLICATION STATE
   *  (Employee 2: Core Engineer)
   * ---------------------------------------------------------- */

  /** Currently visible tab: "timer" | "tasks" | "analytics" | "help" */
  const [tab, setTab] = useState("timer");

  /** List of task objects: { id, text, done } */
  const [tasks, setTasks] = useState([]);

  /** ID of the task currently linked to the timer */
  const [activeTask, setActiveTask] = useState(null);

  /** Completed session log: [{ id, taskId, taskText, date, duration, type }] */
  const [sessions, setSessions] = useState([]);

  /** New task input value */
  const [newTask, setNewTask] = useState("");

  /** Timer state */
  const [timerMode, setTimerMode] = useState("focus"); // "focus" | "shortBreak" | "longBreak"
  const [secondsLeft, setSecondsLeft] = useState(DEFAULTS.FOCUS);
  const [running, setRunning] = useState(false);

  /** Counts consecutive focus sessions to trigger long break */
  const [focusCount, setFocusCount] = useState(0);

  /** Controls first-load animation */
  const [loaded, setLoaded] = useState(false);

  /** Ref for the timer interval */
  const intervalRef = useRef(null);

  /* ----------------------------------------------------------
   *  4b. DATA PERSISTENCE — load on mount, save on change
   *  (Employee 2: Core Engineer)
   * ---------------------------------------------------------- */

  // Load saved data once on mount
  useEffect(() => {
    (async () => {
      const [t, s] = await Promise.all([
        load("ff-tasks", []),
        load("ff-sessions", []),
      ]);
      setTasks(t);
      setSessions(s);
      // Trigger entrance animation after a brief delay
      setTimeout(() => setLoaded(true), 100);
    })();
  }, []);

  // Persist tasks whenever they change (skip initial empty load)
  useEffect(() => {
    if (loaded) save("ff-tasks", tasks);
  }, [tasks, loaded]);

  // Persist sessions whenever they change
  useEffect(() => {
    if (loaded) save("ff-sessions", sessions);
  }, [sessions, loaded]);

  /* ----------------------------------------------------------
   *  4c. TIMER ENGINE
   *  (Employee 2: Core Engineer)
   *  Interval-based countdown that auto-transitions between
   *  focus and break modes, logs completed sessions, and plays
   *  a chime on completion.
   * ---------------------------------------------------------- */

  /**
   * Resets the timer to a specific mode's default duration.
   * @param {string} mode - "focus" | "shortBreak" | "longBreak"
   */
  const resetTimer = useCallback((mode) => {
    clearInterval(intervalRef.current);
    setRunning(false);
    setTimerMode(mode);
    const durations = {
      focus: DEFAULTS.FOCUS,
      shortBreak: DEFAULTS.SHORT_BREAK,
      longBreak: DEFAULTS.LONG_BREAK,
    };
    setSecondsLeft(durations[mode]);
  }, []);

  // Core countdown effect: ticks every second when running
  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          // Session complete — log it and transition
          clearInterval(intervalRef.current);
          setRunning(false);
          playChime();

          // Log the completed session
          const taskObj = tasks.find((t) => t.id === activeTask);
          setSessions((prev) => [
            ...prev,
            {
              id: uid(),
              taskId: activeTask,
              taskText: taskObj?.text || "No task",
              date: today(),
              duration: timerMode === "focus" ? DEFAULTS.FOCUS : timerMode === "shortBreak" ? DEFAULTS.SHORT_BREAK : DEFAULTS.LONG_BREAK,
              type: timerMode,
            },
          ]);

          // Auto-transition: focus -> break, break -> focus
          if (timerMode === "focus") {
            const next = (focusCount + 1) % DEFAULTS.SESSIONS_BEFORE_LONG === 0
              ? "longBreak"
              : "shortBreak";
            setFocusCount((c) => c + 1);
            setTimerMode(next);
            return next === "longBreak" ? DEFAULTS.LONG_BREAK : DEFAULTS.SHORT_BREAK;
          } else {
            setTimerMode("focus");
            return DEFAULTS.FOCUS;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [running, timerMode, activeTask, tasks, focusCount]);

  /* ----------------------------------------------------------
   *  4d. TASK MANAGEMENT HANDLERS
   *  (Employee 2: Core Engineer)
   * ---------------------------------------------------------- */

  /** Adds a new task from the input field */
  const addTask = () => {
    const text = newTask.trim();
    if (!text) return;
    setTasks((prev) => [...prev, { id: uid(), text, done: false }]);
    setNewTask("");
  };

  /** Toggles a task's done state */
  const toggleTask = (id) =>
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );

  /** Deletes a task by ID */
  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (activeTask === id) setActiveTask(null);
  };

  /* ----------------------------------------------------------
   *  4e. ANALYTICS COMPUTATIONS
   *  (Employee 3: Data Viz Lead)
   *  Derives charts and stats from the raw session log.
   * ---------------------------------------------------------- */

  /** Aggregate stats computed from session history */
  const stats = useMemo(() => {
    const focusSessions = sessions.filter((s) => s.type === "focus");
    const totalMinutes = focusSessions.reduce((sum, s) => sum + s.duration / 60, 0);
    const totalSessions = focusSessions.length;
    const uniqueDays = new Set(focusSessions.map((s) => s.date)).size;

    // Last 7 calendar days for the bar chart
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const mins = focusSessions
        .filter((s) => s.date === iso)
        .reduce((sum, s) => sum + s.duration / 60, 0);
      last7.push({ date: iso, label: dayLabel(iso), mins: Math.round(mins) });
    }

    // Task breakdown: how many focus sessions per task
    const taskMap = {};
    focusSessions.forEach((s) => {
      const key = s.taskText || "Unlinked";
      taskMap[key] = (taskMap[key] || 0) + 1;
    });
    const taskBreakdown = Object.entries(taskMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return { totalMinutes: Math.round(totalMinutes), totalSessions, uniqueDays, last7, taskBreakdown };
  }, [sessions]);

  /** Maximum minutes in a single day (for chart scaling) */
  const maxDayMins = Math.max(...stats.last7.map((d) => d.mins), 1);

  /* ----------------------------------------------------------
   *  4f. DERIVED UI STATE
   *  (Employee 1: UX Architect)
   * ---------------------------------------------------------- */

  /** Progress percentage for the circular timer ring */
  const totalForMode =
    timerMode === "focus"
      ? DEFAULTS.FOCUS
      : timerMode === "shortBreak"
      ? DEFAULTS.SHORT_BREAK
      : DEFAULTS.LONG_BREAK;
  const progress = ((totalForMode - secondsLeft) / totalForMode) * 100;

  /** Label for current timer mode */
  const modeLabel =
    timerMode === "focus"
      ? "Focus"
      : timerMode === "shortBreak"
      ? "Short Break"
      : "Long Break";

  /** Active task text for display */
  const activeTaskText = tasks.find((t) => t.id === activeTask)?.text;

  /* ----------------------------------------------------------
   *  4g. RENDER
   *  (Employee 1: UX Architect — layout & styles)
   *  (Employee 3: Data Viz Lead — analytics panel markup)
   * ---------------------------------------------------------- */

  return (
    <div style={styles.root} className={loaded ? "ff-loaded" : ""}>
      {/* -- Global Styles & Keyframes (Employee 1: UX Architect) -- */}
      <style>{`
        /* === Import distinctive typography === */
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Outfit:wght@300;400;500;600;700&display=swap');

        /* === CSS Variables for theming === */
        :root {
          --ff-bg: #0e1117;
          --ff-surface: #161b22;
          --ff-surface2: #1c2333;
          --ff-border: #2a3140;
          --ff-text: #e6edf3;
          --ff-text-dim: #8b949e;
          --ff-accent: #58a6ff;
          --ff-accent-glow: rgba(88,166,255,0.15);
          --ff-focus: #f0883e;
          --ff-break: #3fb950;
          --ff-danger: #f85149;
          --ff-radius: 12px;
        }

        /* === Entrance animation === */
        .ff-loaded .ff-fade {
          opacity: 1;
          transform: translateY(0);
        }
        .ff-fade {
          opacity: 0;
          transform: translateY(12px);
          transition: opacity 0.5s ease, transform 0.5s ease;
        }

        /* === Timer ring animation === */
        @keyframes ff-pulse {
          0%, 100% { filter: drop-shadow(0 0 6px var(--ff-accent)); }
          50% { filter: drop-shadow(0 0 18px var(--ff-accent)); }
        }
        .ff-ring-active { animation: ff-pulse 2s ease-in-out infinite; }

        /* === Button hover effects === */
        .ff-btn {
          cursor: pointer;
          transition: all 0.2s ease;
          border: none;
          font-family: 'Outfit', sans-serif;
        }
        .ff-btn:hover { transform: translateY(-1px); filter: brightness(1.15); }
        .ff-btn:active { transform: translateY(0); }

        /* === Task row hover === */
        .ff-task-row:hover { background: var(--ff-surface2) !important; }

        /* === Tab indicator animation === */
        .ff-tab {
          position: relative;
          cursor: pointer;
          transition: color 0.2s;
        }
        .ff-tab::after {
          content: '';
          position: absolute;
          bottom: -6px;
          left: 0;
          right: 0;
          height: 2px;
          background: var(--ff-accent);
          transform: scaleX(0);
          transition: transform 0.25s ease;
        }
        .ff-tab-active { color: var(--ff-accent) !important; }
        .ff-tab-active::after { transform: scaleX(1); }

        /* === Bar chart animation === */
        .ff-bar {
          transition: height 0.6s cubic-bezier(0.34,1.56,0.64,1);
        }

        /* === Scrollbar styling === */
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: var(--ff-border); border-radius: 3px; }

        /* === Input focus ring === */
        .ff-input:focus {
          outline: none;
          border-color: var(--ff-accent);
          box-shadow: 0 0 0 3px var(--ff-accent-glow);
        }
      `}</style>

      {/* ======================================================
       *  HEADER — App title and navigation tabs
       *  (Employee 1: UX Architect)
       * ====================================================== */}
      <header style={styles.header} className="ff-fade">
        {/* Brand */}
        <div style={styles.brand}>
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="13" stroke="var(--ff-accent)" strokeWidth="2" />
            <path d="M14 6v8l5.5 3.2" stroke="var(--ff-focus)" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span style={styles.brandText}>FocusFlow</span>
        </div>

        {/* Navigation Tabs */}
        <nav style={styles.nav}>
          {[
            { key: "timer", icon: "⏱", label: "Timer" },
            { key: "tasks", icon: "☑", label: "Tasks" },
            { key: "analytics", icon: "📊", label: "Analytics" },
            { key: "help", icon: "?", label: "Help" },
          ].map((t) => (
            <span
              key={t.key}
              className={`ff-tab ${tab === t.key ? "ff-tab-active" : ""}`}
              style={styles.tabItem}
              onClick={() => setTab(t.key)}
            >
              {t.icon} {t.label}
            </span>
          ))}
        </nav>
      </header>

      {/* ======================================================
       *  TAB: TIMER
       *  (Employee 2: Core Engineer — logic)
       *  (Employee 1: UX Architect — circular ring UI)
       * ====================================================== */}
      {tab === "timer" && (
        <div style={styles.timerPage} className="ff-fade">
          {/* Mode selector pills */}
          <div style={styles.modePills}>
            {["focus", "shortBreak", "longBreak"].map((m) => (
              <button
                key={m}
                className="ff-btn"
                onClick={() => resetTimer(m)}
                style={{
                  ...styles.pill,
                  background:
                    timerMode === m
                      ? m === "focus"
                        ? "var(--ff-focus)"
                        : "var(--ff-break)"
                      : "var(--ff-surface2)",
                  color: timerMode === m ? "#fff" : "var(--ff-text-dim)",
                }}
              >
                {m === "focus" ? "Focus" : m === "shortBreak" ? "Short Break" : "Long Break"}
              </button>
            ))}
          </div>

          {/* Circular timer display */}
          <div style={styles.timerRing}>
            <svg
              width="240"
              height="240"
              viewBox="0 0 240 240"
              className={running ? "ff-ring-active" : ""}
            >
              {/* Background circle */}
              <circle
                cx="120"
                cy="120"
                r="108"
                fill="none"
                stroke="var(--ff-border)"
                strokeWidth="6"
              />
              {/* Progress arc — dasharray trick */}
              <circle
                cx="120"
                cy="120"
                r="108"
                fill="none"
                stroke={timerMode === "focus" ? "var(--ff-focus)" : "var(--ff-break)"}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 108}
                strokeDashoffset={2 * Math.PI * 108 * (1 - progress / 100)}
                transform="rotate(-90 120 120)"
                style={{ transition: "stroke-dashoffset 0.4s ease" }}
              />
            </svg>
            {/* Time readout overlaid on the ring */}
            <div style={styles.timerCenter}>
              <div style={styles.timerDigits}>{fmtTime(secondsLeft)}</div>
              <div style={styles.timerLabel}>{modeLabel}</div>
            </div>
          </div>

          {/* Active task indicator */}
          {activeTaskText && (
            <div style={styles.activeTaskBadge}>
              Working on: <strong>{activeTaskText}</strong>
            </div>
          )}
          {!activeTaskText && (
            <div style={{ ...styles.activeTaskBadge, color: "var(--ff-text-dim)" }}>
              No task selected. Pick one in the Tasks tab.
            </div>
          )}

          {/* Timer controls */}
          <div style={styles.timerControls}>
            <button
              className="ff-btn"
              style={{
                ...styles.primaryBtn,
                background: running ? "var(--ff-danger)" : timerMode === "focus" ? "var(--ff-focus)" : "var(--ff-break)",
              }}
              onClick={() => setRunning(!running)}
            >
              {running ? "Pause" : "Start"}
            </button>
            <button
              className="ff-btn"
              style={styles.secondaryBtn}
              onClick={() => resetTimer(timerMode)}
            >
              Reset
            </button>
          </div>

          {/* Session counter */}
          <div style={styles.sessionCounter}>
            Focus sessions today:{" "}
            <strong>
              {sessions.filter((s) => s.date === today() && s.type === "focus").length}
            </strong>
          </div>
        </div>
      )}

      {/* ======================================================
       *  TAB: TASKS
       *  (Employee 2: Core Engineer — CRUD logic)
       *  (Employee 1: UX Architect — list layout)
       * ====================================================== */}
      {tab === "tasks" && (
        <div style={styles.tasksPage} className="ff-fade">
          <h2 style={styles.pageTitle}>Your Tasks</h2>
          <p style={styles.pageSubtitle}>
            Add tasks, then select one to link it to your focus timer.
          </p>

          {/* Add-task input row */}
          <div style={styles.addRow}>
            <input
              className="ff-input"
              style={styles.taskInput}
              placeholder="What will you work on?"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTask()}
            />
            <button className="ff-btn" style={styles.addBtn} onClick={addTask}>
              + Add
            </button>
          </div>

          {/* Task list */}
          <div style={styles.taskList}>
            {tasks.length === 0 && (
              <div style={styles.emptyState}>
                No tasks yet. Add one above to get started!
              </div>
            )}
            {tasks.map((t, i) => (
              <div
                key={t.id}
                className="ff-task-row ff-fade"
                style={{
                  ...styles.taskRow,
                  transitionDelay: `${i * 0.04}s`,
                  borderLeft:
                    activeTask === t.id
                      ? "3px solid var(--ff-accent)"
                      : "3px solid transparent",
                }}
              >
                {/* Checkbox */}
                <span
                  onClick={() => toggleTask(t.id)}
                  style={{
                    ...styles.checkbox,
                    background: t.done ? "var(--ff-break)" : "transparent",
                    borderColor: t.done ? "var(--ff-break)" : "var(--ff-border)",
                  }}
                >
                  {t.done && "✓"}
                </span>

                {/* Task text */}
                <span
                  style={{
                    ...styles.taskText,
                    textDecoration: t.done ? "line-through" : "none",
                    color: t.done ? "var(--ff-text-dim)" : "var(--ff-text)",
                    flex: 1,
                  }}
                >
                  {t.text}
                </span>

                {/* Select button — links task to the timer */}
                <button
                  className="ff-btn"
                  style={{
                    ...styles.selectBtn,
                    background:
                      activeTask === t.id
                        ? "var(--ff-accent)"
                        : "var(--ff-surface2)",
                    color:
                      activeTask === t.id ? "#fff" : "var(--ff-text-dim)",
                  }}
                  onClick={() =>
                    setActiveTask(activeTask === t.id ? null : t.id)
                  }
                >
                  {activeTask === t.id ? "Active" : "Select"}
                </button>

                {/* Delete button */}
                <button
                  className="ff-btn"
                  style={styles.deleteBtn}
                  onClick={() => deleteTask(t.id)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================
       *  TAB: ANALYTICS
       *  (Employee 3: Data Visualization Lead)
       *  Displays summary stats, a 7-day bar chart, and a
       *  task-breakdown list derived from session history.
       * ====================================================== */}
      {tab === "analytics" && (
        <div style={styles.analyticsPage} className="ff-fade">
          <h2 style={styles.pageTitle}>Analytics</h2>
          <p style={styles.pageSubtitle}>
            Your focus history at a glance. Complete sessions to populate data.
          </p>

          {/* Stat cards row */}
          <div style={styles.statRow}>
            {[
              { label: "Total Focus", value: `${stats.totalMinutes} min` },
              { label: "Sessions", value: stats.totalSessions },
              { label: "Active Days", value: stats.uniqueDays },
            ].map((s) => (
              <div key={s.label} style={styles.statCard}>
                <div style={styles.statValue}>{s.value}</div>
                <div style={styles.statLabel}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* 7-Day Focus Chart */}
          <div style={styles.chartCard}>
            <h3 style={styles.chartTitle}>Last 7 Days</h3>
            <div style={styles.chartArea}>
              {stats.last7.map((d) => (
                <div key={d.date} style={styles.barCol}>
                  <div style={styles.barTrack}>
                    <div
                      className="ff-bar"
                      style={{
                        ...styles.bar,
                        height: `${(d.mins / maxDayMins) * 100}%`,
                      }}
                    />
                  </div>
                  <span style={styles.barLabel}>{d.label}</span>
                  <span style={styles.barValue}>{d.mins}m</span>
                </div>
              ))}
            </div>
          </div>

          {/* Task Breakdown */}
          <div style={styles.chartCard}>
            <h3 style={styles.chartTitle}>Top Tasks by Sessions</h3>
            {stats.taskBreakdown.length === 0 && (
              <div style={styles.emptyState}>
                No focus sessions recorded yet.
              </div>
            )}
            {stats.taskBreakdown.map(([name, count], i) => (
              <div key={name} style={styles.breakdownRow}>
                <span style={styles.breakdownRank}>#{i + 1}</span>
                <span style={styles.breakdownName}>{name}</span>
                <span style={styles.breakdownCount}>
                  {count} session{count !== 1 ? "s" : ""}
                </span>
              </div>
            ))}
          </div>

          {/* Clear data button */}
          {sessions.length > 0 && (
            <button
              className="ff-btn"
              style={styles.clearBtn}
              onClick={() => {
                if (confirm("Clear all session history? This cannot be undone.")) {
                  setSessions([]);
                }
              }}
            >
              Clear History
            </button>
          )}
        </div>
      )}

      {/* ======================================================
       *  TAB: HELP / HOW TO USE
       *  (Employee 1: UX Architect — onboarding content)
       * ====================================================== */}
      {tab === "help" && (
        <div style={styles.helpPage} className="ff-fade">
          <h2 style={styles.pageTitle}>How to Use FocusFlow</h2>

          <div style={styles.helpCard}>
            <h3 style={styles.helpHeading}>What is FocusFlow?</h3>
            <p style={styles.helpText}>
              FocusFlow is a productivity app that combines a Pomodoro-style
              focus timer with task management and session analytics. It helps
              you plan your work, stay focused in timed intervals, and
              visualize your productivity trends over time.
            </p>
          </div>

          <div style={styles.helpCard}>
            <h3 style={styles.helpHeading}>Step 1: Add Tasks</h3>
            <p style={styles.helpText}>
              Go to the <strong>Tasks</strong> tab and type what you plan to
              work on. Press Enter or click "+ Add" to create each task. You
              can check tasks off as you finish them.
            </p>
          </div>

          <div style={styles.helpCard}>
            <h3 style={styles.helpHeading}>Step 2: Select a Task</h3>
            <p style={styles.helpText}>
              Click <strong>"Select"</strong> next to any task to link it to
              the timer. When you complete a focus session, it will be logged
              under that task for your analytics.
            </p>
          </div>

          <div style={styles.helpCard}>
            <h3 style={styles.helpHeading}>Step 3: Start the Timer</h3>
            <p style={styles.helpText}>
              Switch to the <strong>Timer</strong> tab and hit{" "}
              <strong>Start</strong>. The default focus session is 25 minutes.
              When it ends, a chime will play and a 5-minute break begins
              automatically. After 4 focus sessions, you get a 15-minute long
              break.
            </p>
          </div>

          <div style={styles.helpCard}>
            <h3 style={styles.helpHeading}>Step 4: Review Analytics</h3>
            <p style={styles.helpText}>
              Visit the <strong>Analytics</strong> tab to see your total focus
              time, session count, a 7-day bar chart, and a breakdown of which
              tasks received the most focus. Use this data to understand and
              improve your work habits.
            </p>
          </div>

          <div style={styles.helpCard}>
            <h3 style={styles.helpHeading}>Tips</h3>
            <p style={styles.helpText}>
              Your tasks and session history are saved automatically between
              visits. You can clear your session history from the Analytics
              tab if you want a fresh start.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================
       *  FOOTER
       *  (Employee 1: UX Architect)
       * ====================================================== */}
      <footer style={styles.footer} className="ff-fade">
        Built by an AI team: UX Architect, Core Engineer, Data Viz Lead
      </footer>
    </div>
  );
}

/* ============================================================
 *  SECTION 5 — STYLE OBJECTS
 *  (Employee 1: UX Architect)
 *  Centralised inline styles using CSS variable references
 *  for consistent theming across all components.
 * ============================================================ */

const styles = {
  /* --- Root & Layout --- */
  root: {
    fontFamily: "'Outfit', sans-serif",
    background: "var(--ff-bg)",
    color: "var(--ff-text)",
    minHeight: "100vh",
    maxWidth: 540,
    margin: "0 auto",
    padding: "0 20px 40px",
  },

  /* --- Header --- */
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "20px 0 16px",
    borderBottom: "1px solid var(--ff-border)",
    flexWrap: "wrap",
    gap: 12,
  },
  brand: {
    display: "flex",
    alignItems: "center",
    gap: 10,
  },
  brandText: {
    fontFamily: "'Space Mono', monospace",
    fontSize: 20,
    fontWeight: 700,
    letterSpacing: "-0.5px",
    color: "var(--ff-accent)",
  },
  nav: {
    display: "flex",
    gap: 20,
  },
  tabItem: {
    fontSize: 14,
    fontWeight: 500,
    color: "var(--ff-text-dim)",
    padding: "4px 0",
    userSelect: "none",
  },

  /* --- Timer Page --- */
  timerPage: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    paddingTop: 32,
    gap: 24,
  },
  modePills: {
    display: "flex",
    gap: 8,
  },
  pill: {
    padding: "8px 18px",
    borderRadius: 20,
    fontSize: 13,
    fontWeight: 600,
  },
  timerRing: {
    position: "relative",
    width: 240,
    height: 240,
  },
  timerCenter: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
  },
  timerDigits: {
    fontFamily: "'Space Mono', monospace",
    fontSize: 48,
    fontWeight: 700,
    letterSpacing: 2,
  },
  timerLabel: {
    fontSize: 13,
    color: "var(--ff-text-dim)",
    marginTop: 4,
    fontWeight: 500,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  activeTaskBadge: {
    fontSize: 13,
    color: "var(--ff-text)",
    background: "var(--ff-surface)",
    padding: "8px 16px",
    borderRadius: 8,
    maxWidth: "90%",
    textAlign: "center",
    lineHeight: 1.5,
  },
  timerControls: {
    display: "flex",
    gap: 12,
  },
  primaryBtn: {
    padding: "12px 36px",
    borderRadius: 10,
    fontSize: 16,
    fontWeight: 600,
    color: "#fff",
  },
  secondaryBtn: {
    padding: "12px 24px",
    borderRadius: 10,
    fontSize: 16,
    fontWeight: 600,
    color: "var(--ff-text-dim)",
    background: "var(--ff-surface2)",
  },
  sessionCounter: {
    fontSize: 13,
    color: "var(--ff-text-dim)",
  },

  /* --- Tasks Page --- */
  tasksPage: {
    paddingTop: 28,
  },
  pageTitle: {
    fontFamily: "'Space Mono', monospace",
    fontSize: 22,
    fontWeight: 700,
    margin: 0,
  },
  pageSubtitle: {
    fontSize: 14,
    color: "var(--ff-text-dim)",
    margin: "6px 0 20px",
  },
  addRow: {
    display: "flex",
    gap: 8,
    marginBottom: 16,
  },
  taskInput: {
    flex: 1,
    padding: "10px 14px",
    borderRadius: "var(--ff-radius)",
    border: "1px solid var(--ff-border)",
    background: "var(--ff-surface)",
    color: "var(--ff-text)",
    fontSize: 14,
    fontFamily: "'Outfit', sans-serif",
    transition: "border-color 0.2s, box-shadow 0.2s",
  },
  addBtn: {
    padding: "10px 18px",
    borderRadius: "var(--ff-radius)",
    background: "var(--ff-accent)",
    color: "#fff",
    fontSize: 14,
    fontWeight: 600,
  },
  taskList: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  taskRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    borderRadius: 10,
    background: "var(--ff-surface)",
    transition: "background 0.15s",
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    border: "2px solid",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    fontWeight: 700,
    color: "#fff",
    cursor: "pointer",
    flexShrink: 0,
    transition: "all 0.15s",
  },
  taskText: {
    fontSize: 14,
    lineHeight: 1.4,
  },
  selectBtn: {
    padding: "5px 12px",
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 600,
    flexShrink: 0,
  },
  deleteBtn: {
    padding: "5px 8px",
    borderRadius: 6,
    fontSize: 12,
    background: "transparent",
    color: "var(--ff-text-dim)",
    flexShrink: 0,
  },
  emptyState: {
    textAlign: "center",
    color: "var(--ff-text-dim)",
    padding: "40px 0",
    fontSize: 14,
  },

  /* --- Analytics Page (Employee 3: Data Viz Lead) --- */
  analyticsPage: {
    paddingTop: 28,
  },
  statRow: {
    display: "flex",
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    background: "var(--ff-surface)",
    borderRadius: "var(--ff-radius)",
    padding: "16px 12px",
    textAlign: "center",
  },
  statValue: {
    fontFamily: "'Space Mono', monospace",
    fontSize: 22,
    fontWeight: 700,
    color: "var(--ff-accent)",
  },
  statLabel: {
    fontSize: 11,
    color: "var(--ff-text-dim)",
    marginTop: 4,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  chartCard: {
    background: "var(--ff-surface)",
    borderRadius: "var(--ff-radius)",
    padding: 20,
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: 600,
    margin: "0 0 16px",
  },
  chartArea: {
    display: "flex",
    gap: 8,
    alignItems: "flex-end",
    height: 140,
  },
  barCol: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
  },
  barTrack: {
    width: "100%",
    height: 100,
    background: "var(--ff-surface2)",
    borderRadius: 6,
    display: "flex",
    alignItems: "flex-end",
    overflow: "hidden",
  },
  bar: {
    width: "100%",
    background: "linear-gradient(to top, var(--ff-accent), #79c0ff)",
    borderRadius: 6,
    minHeight: 2,
  },
  barLabel: {
    fontSize: 11,
    color: "var(--ff-text-dim)",
  },
  barValue: {
    fontSize: 10,
    color: "var(--ff-text-dim)",
  },
  breakdownRow: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 0",
    borderBottom: "1px solid var(--ff-border)",
  },
  breakdownRank: {
    fontFamily: "'Space Mono', monospace",
    fontSize: 12,
    color: "var(--ff-accent)",
    width: 28,
  },
  breakdownName: {
    flex: 1,
    fontSize: 14,
  },
  breakdownCount: {
    fontSize: 12,
    color: "var(--ff-text-dim)",
  },
  clearBtn: {
    marginTop: 8,
    padding: "8px 18px",
    borderRadius: 8,
    background: "var(--ff-surface)",
    color: "var(--ff-danger)",
    fontSize: 13,
    fontWeight: 500,
    border: "1px solid var(--ff-danger)",
  },

  /* --- Help Page (Employee 1: UX Architect) --- */
  helpPage: {
    paddingTop: 28,
  },
  helpCard: {
    background: "var(--ff-surface)",
    borderRadius: "var(--ff-radius)",
    padding: 20,
    marginBottom: 12,
  },
  helpHeading: {
    fontSize: 15,
    fontWeight: 600,
    margin: "0 0 8px",
    color: "var(--ff-accent)",
  },
  helpText: {
    fontSize: 14,
    lineHeight: 1.7,
    color: "var(--ff-text-dim)",
    margin: 0,
  },

  /* --- Footer --- */
  footer: {
    textAlign: "center",
    fontSize: 11,
    color: "var(--ff-text-dim)",
    marginTop: 40,
    paddingTop: 16,
    borderTop: "1px solid var(--ff-border)",
  },
};