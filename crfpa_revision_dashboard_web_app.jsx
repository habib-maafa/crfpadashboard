import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Search,
  LogOut,
  Settings,
  Timer,
  CheckCircle2,
  Circle,
  Plus,
  Users,
  BookOpen,
  AlertTriangle,
  TrendingUp,
  ChevronRight,
  KeyRound,
  Mail,
  User,
  Lock,
  ArrowLeft,
} from "lucide-react";

/**
 * CRFPA Revision Dashboard — Single-file React app (preview-ready)
 * UI inspired by the provided minimal dashboard: soft cards, airy layout, coral accent.
 *
 * Notes:
 * - Data persists in localStorage.
 * - Auth is local demo (email+password stored locally).
 * - Collaboration is simulated: you can add "friends" by selecting demo users.
 */

// -----------------------------
// Theme & UI helpers
// -----------------------------

const ACCENT = "#F05A3A"; // coral-orange

const cls = (...s) => s.filter(Boolean).join(" ");

function formatMinutes(mins) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h <= 0) return `${r} min`;
  return `${h} h ${r.toString().padStart(2, "0")}`;
}

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function weekKey(date = new Date()) {
  // ISO week key: YYYY-W##
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function safeParse(json, fallback) {
  try {
    const v = JSON.parse(json);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

function pct(n, d) {
  if (!d) return 0;
  return Math.round((n / d) * 100);
}

// -----------------------------
// Seed data
// -----------------------------

const SUBJECTS = [
  { id: "fiscal", name: "Droit fiscal", icon: "fiscal" },
  { id: "oblig", name: "Droit des obligations", icon: "oblig" },
  { id: "proc", name: "Procédure civile", icon: "proc" },
];

const STEPS = [
  { id: "read", label: "Lecture" },
  { id: "practice", label: "Exercices" },
  { id: "sheet", label: "Fiche" },
];

function createSeedCourse() {
  // Minimal demo themes. You will replace with your real sommaire later.
  const themes = [];
  const make = (subjectId, title, pages) => ({
    id: uid("theme"),
    subjectId,
    title,
    pages,
    steps: { read: false, practice: false, sheet: false },
    timeMinutes: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  themes.push(
    make("fiscal", "Champ d'application de la TVA", 22),
    make("fiscal", "Exigibilité / Déductibilité", 18),
    make("fiscal", "IS — résultat fiscal", 30),
    make("fiscal", "Plus-values professionnelles", 16),
    make("fiscal", "Contrôle et contentieux", 14),

    make("oblig", "Formation du contrat", 26),
    make("oblig", "Exécution — bonne foi", 20),
    make("oblig", "Inexécution — sanctions", 28),
    make("oblig", "Responsabilité civile", 24),
    make("oblig", "Régimes spéciaux", 18),

    make("proc", "Principes directeurs du procès", 20),
    make("proc", "Compétence juridictionnelle", 22),
    make("proc", "Instance & incidents", 26),
    make("proc", "Voies de recours", 24),
    make("proc", "Exécution forcée", 18)
  );

  return themes;
}

function seedFriends() {
  const base = Date.now();
  return [
    {
      id: "u_demo_1",
      name: "Nora",
      email: "nora@crfpa.app",
      avatar: "https://api.dicebear.com/8.x/lorelei/svg?seed=Nora",
      progress: { globalPct: 31, weeklyHours: 6.5, top: "Procédure" },
      lastActive: base - 2 * 3600 * 1000,
    },
    {
      id: "u_demo_2",
      name: "Sami",
      email: "sami@crfpa.app",
      avatar: "https://api.dicebear.com/8.x/lorelei/svg?seed=Sami",
      progress: { globalPct: 44, weeklyHours: 8.0, top: "Obligations" },
      lastActive: base - 30 * 60 * 1000,
    },
  ];
}

// -----------------------------
// Storage
// -----------------------------

const LS = {
  users: "crfpa_users",
  session: "crfpa_session",
  themes: "crfpa_themes",
  mistakes: "crfpa_mistakes",
  activity: "crfpa_activity",
  friends: "crfpa_friends",
};

function loadUsers() {
  return safeParse(localStorage.getItem(LS.users), []);
}

function saveUsers(users) {
  localStorage.setItem(LS.users, JSON.stringify(users));
}

function loadThemes() {
  const v = safeParse(localStorage.getItem(LS.themes), null);
  if (!v) {
    const seed = createSeedCourse();
    localStorage.setItem(LS.themes, JSON.stringify(seed));
    return seed;
  }
  return v;
}

function saveThemes(themes) {
  localStorage.setItem(LS.themes, JSON.stringify(themes));
}

function loadMistakes() {
  const v = safeParse(localStorage.getItem(LS.mistakes), null);
  if (!v) {
    const seed = [
      {
        id: uid("mist"),
        subjectId: "fiscal",
        themeTitle: "Exigibilité / Déductibilité",
        title: "Confusion exigibilité vs déductibilité",
        severity: "important",
        fix: "Revoir les conditions + faire un mini tableau comparatif.",
        resolved: false,
        createdAt: Date.now() - 3 * 24 * 3600 * 1000,
      },
      {
        id: uid("mist"),
        subjectId: "proc",
        themeTitle: "Voies de recours",
        title: "Oublier les délais d'appel",
        severity: "moyen",
        fix: "Créer une fiche 'Délais' + flashcards.",
        resolved: false,
        createdAt: Date.now() - 2 * 24 * 3600 * 1000,
      },
    ];
    localStorage.setItem(LS.mistakes, JSON.stringify(seed));
    return seed;
  }
  return v;
}

function saveMistakes(m) {
  localStorage.setItem(LS.mistakes, JSON.stringify(m));
}

function loadActivity() {
  const v = safeParse(localStorage.getItem(LS.activity), null);
  if (!v) {
    const seed = {
      dailyPages: {
        [todayISO()]: 8,
      },
      dailyMinutes: {
        [todayISO()]: 55,
      },
    };
    localStorage.setItem(LS.activity, JSON.stringify(seed));
    return seed;
  }
  return v;
}

function saveActivity(a) {
  localStorage.setItem(LS.activity, JSON.stringify(a));
}

function loadFriends() {
  const v = safeParse(localStorage.getItem(LS.friends), null);
  if (!v) {
    const seed = { available: seedFriends(), connectedIds: [] };
    localStorage.setItem(LS.friends, JSON.stringify(seed));
    return seed;
  }
  return v;
}

function saveFriends(f) {
  localStorage.setItem(LS.friends, JSON.stringify(f));
}

function getSession() {
  return safeParse(localStorage.getItem(LS.session), null);
}

function setSession(s) {
  localStorage.setItem(LS.session, JSON.stringify(s));
}

function clearSession() {
  localStorage.removeItem(LS.session);
}

// -----------------------------
// Core calculations
// -----------------------------

function calcThemeProgress(theme) {
  const done = STEPS.filter((s) => theme.steps?.[s.id]).length;
  return {
    stepsDone: done,
    stepsTotal: STEPS.length,
    pct: Math.round((done / STEPS.length) * 100),
    isDone: done === STEPS.length,
  };
}

function calcSubjectStats(themes, subjectId) {
  const items = themes.filter((t) => t.subjectId === subjectId);
  const pagesTotal = items.reduce((a, t) => a + (t.pages || 0), 0);
  const stepsTotal = items.length * STEPS.length;
  const stepsDone = items.reduce((a, t) => a + calcThemeProgress(t).stepsDone, 0);
  const pagesRead = items.reduce((a, t) => a + (t.steps.read ? t.pages : 0), 0);
  const timeMinutes = items.reduce((a, t) => a + (t.timeMinutes || 0), 0);
  return {
    themesCount: items.length,
    stepsDone,
    stepsTotal,
    pct: stepsTotal ? Math.round((stepsDone / stepsTotal) * 100) : 0,
    pagesRead,
    pagesTotal,
    timeMinutes,
  };
}

function calcGlobalStats(themes) {
  const pagesTotal = themes.reduce((a, t) => a + (t.pages || 0), 0);
  const pagesRead = themes.reduce((a, t) => a + (t.steps.read ? t.pages : 0), 0);
  const stepsDone = themes.reduce((a, t) => a + calcThemeProgress(t).stepsDone, 0);
  const stepsTotal = themes.length * STEPS.length;
  const timeMinutes = themes.reduce((a, t) => a + (t.timeMinutes || 0), 0);
  const themesDone = themes.filter((t) => calcThemeProgress(t).isDone).length;

  return {
    pagesTotal,
    pagesRead,
    stepsDone,
    stepsTotal,
    pct: stepsTotal ? Math.round((stepsDone / stepsTotal) * 100) : 0,
    timeMinutes,
    themesDone,
    themesTotal: themes.length,
  };
}

function pickNextAction(themes) {
  // Choose next theme with earliest missing step (read -> practice -> sheet)
  // Prioritize themes with read=false, then practice=false, then sheet=false
  const stepOrder = ["read", "practice", "sheet"];
  const candidates = themes
    .map((t) => {
      const missing = stepOrder.find((s) => !t.steps?.[s]);
      return { theme: t, missing };
    })
    .filter((x) => x.missing);

  if (!candidates.length) return null;

  const score = (c) => {
    // read missing highest priority
    if (c.missing === "read") return 0;
    if (c.missing === "practice") return 1;
    return 2;
  };

  candidates.sort((a, b) => score(a) - score(b));
  return candidates[0];
}

// -----------------------------
// Components — atoms
// -----------------------------

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-[#F7F7F8] text-zinc-900">
      <div className="mx-auto max-w-[1300px] px-4 py-6 md:px-8">{children}</div>
    </div>
  );
}

function Card({ className, children }) {
  return (
    <div
      className={cls(
        "rounded-3xl bg-white shadow-[0_10px_30px_rgba(0,0,0,0.05)] ring-1 ring-black/5",
        className
      )}
    >
      {children}
    </div>
  );
}

function Pill({ children, className }) {
  return (
    <span
      className={cls(
        "inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 text-xs text-zinc-700",
        className
      )}
    >
      {children}
    </span>
  );
}

function Button({ children, onClick, variant = "primary", className, disabled }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed";
  const styles = {
    primary: `bg-[${ACCENT}] text-white hover:opacity-95`,
    ghost: "bg-zinc-100 text-zinc-900 hover:bg-zinc-200",
    subtle: "bg-white text-zinc-900 hover:bg-zinc-50 ring-1 ring-black/10",
    danger: "bg-zinc-900 text-white hover:opacity-95",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cls(base, styles[variant], className)}
      style={variant === "primary" ? { backgroundColor: ACCENT } : undefined}
    >
      {children}
    </button>
  );
}

function Input({ icon: Icon, ...props }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-zinc-100 px-4 py-3">
      {Icon ? <Icon className="h-4 w-4 text-zinc-500" /> : null}
      <input
        {...props}
        className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-500"
      />
    </div>
  );
}

function Divider() {
  return <div className="h-px w-full bg-zinc-200/70" />;
}

function ProgressRing({ value, label, sublabel }) {
  const size = 120;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  const dash = (v / 100) * c;
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} className="shrink-0">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#EAEAEA"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ACCENT}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-zinc-900"
          style={{ fontSize: 22, fontWeight: 700 }}
        >
          {v}%
        </text>
      </svg>
      <div>
        <div className="text-sm font-semibold text-zinc-900">{label}</div>
        <div className="text-xs text-zinc-500">{sublabel}</div>
      </div>
    </div>
  );
}

function MiniStat({ title, value, hint, icon: Icon }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-zinc-500">{title}</div>
          <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
          {hint ? <div className="mt-1 text-xs text-zinc-500">{hint}</div> : null}
        </div>
        {Icon ? (
          <div className="rounded-2xl bg-zinc-100 p-3">
            <Icon className="h-5 w-5 text-zinc-700" />
          </div>
        ) : null}
      </div>
    </Card>
  );
}

function StepPills({ steps }) {
  return (
    <div className="flex flex-wrap gap-2">
      {STEPS.map((s) => {
        const done = !!steps?.[s.id];
        return (
          <Pill
            key={s.id}
            className={cls(done ? "bg-orange-50 text-orange-700" : "")}
          >
            {done ? (
              <CheckCircle2 className="h-3.5 w-3.5" style={{ color: ACCENT }} />
            ) : (
              <Circle className="h-3.5 w-3.5" />
            )}
            {s.label}
          </Pill>
        );
      })}
    </div>
  );
}

function SubjectBadge({ subjectId }) {
  const s = SUBJECTS.find((x) => x.id === subjectId);
  return (
    <Pill className="bg-zinc-50 ring-1 ring-black/5">
      <BookOpen className="h-3.5 w-3.5" />
      {s?.name ?? "Matière"}
    </Pill>
  );
}

function Toast({ show, title, subtitle, onClose }) {
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed bottom-6 right-6 z-50"
        >
          <Card className="w-[320px] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">{title}</div>
                {subtitle ? <div className="mt-1 text-xs text-zinc-500">{subtitle}</div> : null}
              </div>
              <button
                onClick={onClose}
                className="rounded-xl bg-zinc-100 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-200"
              >
                OK
              </button>
            </div>
          </Card>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

// -----------------------------
// Charts
// -----------------------------

function ProgressLine({ activity }) {
  // Show last 7 days pages
  const data = useMemo(() => {
    const out = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(5, 10); // MM-DD
      const iso = d.toISOString().slice(0, 10);
      const pages = activity.dailyPages?.[iso] || 0;
      out.push({ day: key, pages });
    }
    return out;
  }, [activity]);

  return (
    <div className="h-[160px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#777" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#777" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              borderRadius: 16,
              border: "1px solid rgba(0,0,0,0.08)",
              boxShadow: "0 10px 30px rgba(0,0,0,0.08)",
            }}
            labelStyle={{ fontSize: 12, color: "#666" }}
          />
          <Line
            type="monotone"
            dataKey="pages"
            stroke={ACCENT}
            strokeWidth={3}
            dot={false}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function SplitPie({ themes }) {
  const stats = useMemo(() => {
    return SUBJECTS.map((s) => {
      const st = calcSubjectStats(themes, s.id);
      return { name: s.name, value: st.timeMinutes };
    });
  }, [themes]);

  const total = stats.reduce((a, x) => a + x.value, 0) || 1;

  return (
    <div className="flex items-center gap-4">
      <div className="h-[140px] w-[140px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={stats} dataKey="value" innerRadius={46} outerRadius={66} paddingAngle={2}>
              {stats.map((_, i) => (
                <Cell key={i} fill={i === 0 ? ACCENT : i === 1 ? "#111827" : "#D4D4D8"} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2">
        {stats.map((s, i) => (
          <div key={s.name} className="flex items-center gap-2 text-xs text-zinc-600">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: i === 0 ? ACCENT : i === 1 ? "#111827" : "#D4D4D8" }}
            />
            <span className="w-[165px] truncate">{s.name}</span>
            <span className="ml-auto font-medium text-zinc-900">
              {Math.round((s.value / total) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// -----------------------------
// Navigation & Layout
// -----------------------------

const PAGES = {
  login: "login",
  signup: "signup",
  dashboard: "dashboard",
  subjects: "subjects",
  subject: "subject",
  theme: "theme",
  mistakes: "mistakes",
  friends: "friends",
  profile: "profile",
};

function TopBar({ user, onNav, onLogout }) {
  return (
    <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-900 text-white">
          <span className="text-sm font-semibold">N°</span>
        </div>
        <div>
          <div className="text-sm font-semibold">CRFPA Dashboard</div>
          <div className="text-xs text-zinc-500">Suivi de révision • objectif septembre 2026</div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="hidden w-[300px] md:block">
          <Input placeholder="Rechercher un thème..." icon={Search} />
        </div>
        <button
          onClick={() => onNav(PAGES.profile)}
          className="flex items-center gap-3 rounded-3xl bg-white px-3 py-2 ring-1 ring-black/5 hover:bg-zinc-50"
        >
          <img
            src={user.avatar}
            alt="avatar"
            className="h-9 w-9 rounded-2xl bg-zinc-100"
          />
          <div className="hidden md:block">
            <div className="text-sm font-semibold leading-tight">{user.name}</div>
            <div className="text-xs text-zinc-500 leading-tight">Étudiant CRFPA</div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-500" />
        </button>

        <Button variant="ghost" onClick={onLogout} className="px-3">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function SideNav({ active, onNav }) {
  const items = [
    { id: PAGES.dashboard, label: "Dashboard", icon: TrendingUp },
    { id: PAGES.subjects, label: "Matières", icon: BookOpen },
    { id: PAGES.mistakes, label: "Erreurs & conseils", icon: AlertTriangle },
    { id: PAGES.friends, label: "Amis", icon: Users },
    { id: PAGES.profile, label: "Profil", icon: Settings },
  ];

  return (
    <Card className="hidden h-[650px] w-[270px] flex-col justify-between p-4 md:flex">
      <div>
        <div className="mb-3 rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
          <div className="text-xs text-zinc-500">Aujourd'hui</div>
          <div className="mt-1 text-lg font-semibold">{new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "long" })}</div>
          <div className="mt-3">
            <Button onClick={() => onNav(PAGES.dashboard)} className="w-full">
              Voir mon dashboard <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          {items.map((it) => {
            const is = active === it.id;
            return (
              <button
                key={it.id}
                onClick={() => onNav(it.id)}
                className={cls(
                  "flex w-full items-center justify-between rounded-3xl px-4 py-3 text-sm ring-1 ring-black/5 transition",
                  is ? "bg-zinc-900 text-white" : "bg-white hover:bg-zinc-50"
                )}
              >
                <span className="flex items-center gap-3">
                  <it.icon className={cls("h-4 w-4", is ? "text-white" : "text-zinc-700")} />
                  {it.label}
                </span>
                <ChevronRight className={cls("h-4 w-4", is ? "text-white" : "text-zinc-400")} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
        <div className="text-xs text-zinc-500">Conseil rapide</div>
        <div className="mt-2 text-sm font-medium">Une fiche = 1 page max</div>
        <div className="mt-1 text-xs text-zinc-500">
          Si tu dépasses, découpe en « règles + exceptions + 3 cas ».
        </div>
      </div>
    </Card>
  );
}

function MobileNav({ active, onNav }) {
  const items = [
    { id: PAGES.dashboard, label: "Home", icon: TrendingUp },
    { id: PAGES.subjects, label: "Matières", icon: BookOpen },
    { id: PAGES.mistakes, label: "Erreurs", icon: AlertTriangle },
    { id: PAGES.friends, label: "Amis", icon: Users },
    { id: PAGES.profile, label: "Profil", icon: Settings },
  ];

  return (
    <div className="fixed bottom-4 left-0 right-0 z-40 mx-auto w-[92%] max-w-[600px] md:hidden">
      <Card className="px-3 py-2">
        <div className="flex items-center justify-between">
          {items.map((it) => {
            const is = active === it.id;
            return (
              <button
                key={it.id}
                onClick={() => onNav(it.id)}
                className={cls(
                  "flex flex-col items-center gap-1 rounded-2xl px-3 py-2 text-xs",
                  is ? "bg-zinc-900 text-white" : "text-zinc-600"
                )}
              >
                <it.icon className={cls("h-4 w-4", is ? "text-white" : "text-zinc-600")} />
                {it.label}
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

// -----------------------------
// Auth Pages
// -----------------------------

function AuthLayout({ children }) {
  return (
    <Shell>
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="p-7 md:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-900 text-white">
              <span className="text-sm font-semibold">N°</span>
            </div>
            <div>
              <div className="text-sm font-semibold">CRFPA Dashboard</div>
              <div className="text-xs text-zinc-500">Minimal • motivant • ultra simple</div>
            </div>
          </div>

          <div className="mt-8">{children}</div>
        </Card>

        <div className="hidden md:block">
          <Card className="h-full p-10">
            <div className="text-xs text-zinc-500">Ton coach de progression</div>
            <div className="mt-2 text-3xl font-semibold tracking-tight">
              Révise, mesure,
              <span style={{ color: ACCENT }}> progresse</span>.
            </div>
            <div className="mt-3 max-w-md text-sm text-zinc-500">
              Suis tes pages lues, tes heures et ton workflow (Lecture → Exercices → Fiche). Ajoute tes erreurs et bosse avec tes amis.
            </div>

            <div className="mt-8 grid gap-4">
              <MiniStat title="Progression" value="0 → 100%" hint="Visualisée en temps réel" icon={TrendingUp} />
              <MiniStat title="Workflow" value="3 étapes" hint="Lecture • Exercices • Fiche" icon={CheckCircle2} />
              <MiniStat title="Erreurs" value="Journal" hint="Pour ne plus les refaire" icon={AlertTriangle} />
            </div>
          </Card>
        </div>
      </div>
    </Shell>
  );
}

function LoginPage({ onLogin, onGoSignup }) {
  const [email, setEmail] = useState("habib@crfpa.app");
  const [password, setPassword] = useState("demo");

  return (
    <AuthLayout>
      <div className="text-sm font-semibold">Connexion</div>
      <div className="mt-1 text-xs text-zinc-500">Accède à ton tableau de bord CRFPA.</div>

      <div className="mt-6 space-y-3">
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" icon={Mail} />
        <Input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mot de passe"
          type="password"
          icon={Lock}
        />

        <Button onClick={() => onLogin({ email, password })} className="w-full">
          <KeyRound className="h-4 w-4" />
          Se connecter
        </Button>

        <div className="flex items-center justify-between">
          <button className="text-xs text-zinc-500 hover:text-zinc-900">Mot de passe oublié</button>
          <button onClick={onGoSignup} className="text-xs font-medium" style={{ color: ACCENT }}>
            Créer un compte
          </button>
        </div>

        <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
          <div className="text-xs text-zinc-500">Mode démo</div>
          <div className="mt-1 text-sm font-medium">Email: habib@crfpa.app</div>
          <div className="text-sm font-medium">MDP: demo</div>
        </div>
      </div>
    </AuthLayout>
  );
}

function SignupPage({ onSignup, onGoLogin }) {
  const [name, setName] = useState("Habib");
  const [email, setEmail] = useState("habib@crfpa.app");
  const [password, setPassword] = useState("demo");

  return (
    <AuthLayout>
      <div className="text-sm font-semibold">Inscription</div>
      <div className="mt-1 text-xs text-zinc-500">Crée ton espace de révision CRFPA.</div>

      <div className="mt-6 space-y-3">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Prénom" icon={User} />
        <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" icon={Mail} />
        <Input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mot de passe"
          type="password"
          icon={Lock}
        />

        <Button onClick={() => onSignup({ name, email, password })} className="w-full">
          <Plus className="h-4 w-4" />
          Créer mon compte
        </Button>

        <div className="flex items-center justify-end">
          <button onClick={onGoLogin} className="text-xs font-medium" style={{ color: ACCENT }}>
            J'ai déjà un compte
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}

// -----------------------------
// App Pages
// -----------------------------

function DashboardPage({ themes, mistakes, activity, onOpenTheme, onNav, onStartTimer }) {
  const global = useMemo(() => calcGlobalStats(themes), [themes]);
  const next = useMemo(() => pickNextAction(themes), [themes]);

  const todayPages = activity.dailyPages?.[todayISO()] || 0;
  const todayMinutes = activity.dailyMinutes?.[todayISO()] || 0;

  const recentMistakes = useMemo(() => {
    return [...mistakes]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 3);
  }, [mistakes]);

  return (
    <div className="grid gap-4 md:grid-cols-12">
      <div className="md:col-span-7">
        <Card className="p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-xs text-zinc-500">Progression globale</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">
                {global.pct}% • <span className="text-zinc-500">CRFPA septembre 2026</span>
              </div>
              <div className="mt-2 text-sm text-zinc-500">
                {global.themesDone}/{global.themesTotal} thèmes terminés • {global.pagesRead}/{global.pagesTotal} pages lues
              </div>
            </div>
            <ProgressRing
              value={global.pct}
              label="Avancement"
              sublabel="Lecture → Exercices → Fiche"
            />
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <MiniStat title="Aujourd'hui" value={`${todayPages} pages`} hint={`${formatMinutes(todayMinutes)} de travail`} icon={TrendingUp} />
            <MiniStat title="Temps total" value={formatMinutes(global.timeMinutes)} hint="toutes matières" icon={Timer} />
            <MiniStat title="Pages lues" value={`${global.pagesRead}`} hint="lecture validée" icon={BookOpen} />
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Pages lues (7 jours)</div>
                <div className="text-xs text-zinc-500">Simple, minimal, utile.</div>
              </div>
              <Pill>
                Weekly <ChevronRight className="h-3.5 w-3.5" />
              </Pill>
            </div>
            <div className="mt-3">
              <ProgressLine activity={activity} />
            </div>
          </div>
        </Card>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Répartition du temps</div>
                <div className="text-xs text-zinc-500">Fiscal / Obligations / Procédure</div>
              </div>
              <Pill>
                Insights <ChevronRight className="h-3.5 w-3.5" />
              </Pill>
            </div>
            <div className="mt-4">
              <SplitPie themes={themes} />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Erreurs à ne pas refaire</div>
                <div className="text-xs text-zinc-500">Ton anti-oubli (gold).</div>
              </div>
              <Button variant="ghost" onClick={() => onNav(PAGES.mistakes)} className="px-3">
                Voir <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 space-y-3">
              {recentMistakes.map((m) => (
                <div key={m.id} className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <SubjectBadge subjectId={m.subjectId} />
                        <Pill
                          className={cls(
                            m.severity === "important"
                              ? "bg-orange-50 text-orange-700"
                              : m.severity === "moyen"
                              ? "bg-zinc-100"
                              : "bg-zinc-50"
                          )}
                        >
                          {m.severity}
                        </Pill>
                      </div>
                      <div className="mt-2 text-sm font-semibold">{m.title}</div>
                      <div className="mt-1 text-xs text-zinc-500">{m.fix}</div>
                    </div>
                    <AlertTriangle className="h-5 w-5 text-zinc-400" />
                  </div>
                </div>
              ))}
              {!recentMistakes.length ? (
                <div className="text-xs text-zinc-500">Aucune erreur enregistrée. Ajoute tes pièges ici.</div>
              ) : null}
            </div>
          </Card>
        </div>
      </div>

      <div className="md:col-span-5">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold">Prochaine action</div>
              <div className="text-xs text-zinc-500">Le plus important : avancer.</div>
            </div>
            <Pill>
              Today <ChevronRight className="h-3.5 w-3.5" />
            </Pill>
          </div>

          <div className="mt-5 rounded-3xl bg-zinc-50 p-5 ring-1 ring-black/5">
            {next ? (
              <>
                <div className="flex items-center gap-2">
                  <SubjectBadge subjectId={next.theme.subjectId} />
                  <Pill className="bg-white ring-1 ring-black/5">
                    {next.missing === "read" ? "Lecture" : next.missing === "practice" ? "Exercices" : "Fiche"}
                  </Pill>
                </div>
                <div className="mt-3 text-lg font-semibold tracking-tight">{next.theme.title}</div>
                <div className="mt-1 text-sm text-zinc-500">
                  {next.theme.pages} pages • {formatMinutes(next.theme.timeMinutes)} déjà passées
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={() => onOpenTheme(next.theme.id)}>
                    Continuer <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" onClick={() => onStartTimer(next.theme.id)}>
                    <Timer className="h-4 w-4" />
                    Démarrer une session
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold">Tout est terminé 🎉</div>
                <div className="mt-1 text-xs text-zinc-500">Ajoute ton vrai sommaire pour continuer.</div>
              </>
            )}
          </div>

          <div className="mt-5">
            <div className="text-sm font-semibold">Matières</div>
            <div className="mt-3 grid gap-3">
              {SUBJECTS.map((s) => {
                const st = calcSubjectStats(themes, s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => onNav(PAGES.subject, { subjectId: s.id })}
                    className="rounded-3xl bg-white p-4 text-left ring-1 ring-black/5 transition hover:bg-zinc-50"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold">{s.name}</div>
                        <div className="mt-1 text-xs text-zinc-500">
                          {st.pagesRead}/{st.pagesTotal} pages • {formatMinutes(st.timeMinutes)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Pill className="bg-zinc-100">{st.pct}%</Pill>
                        <ChevronRight className="h-4 w-4 text-zinc-400" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-6">
            <div className="text-sm font-semibold">Focus</div>
            <div className="mt-1 text-xs text-zinc-500">Micro-objectif : 45 minutes.</div>
            <div className="mt-4">
              <Button variant="primary" onClick={() => onStartTimer(next?.theme?.id)} className="w-full">
                <Timer className="h-4 w-4" />
                Lancer 45 min
              </Button>
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-sm font-semibold">Astuce</div>
            <div className="mt-1 text-xs text-zinc-500">
              Quand tu termines un thème : fais 3 questions de contrôle.
            </div>
            <div className="mt-4">
              <Button variant="ghost" onClick={() => onNav(PAGES.mistakes)} className="w-full">
                Ajouter une erreur <Plus className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SubjectsPage({ themes, onNav }) {
  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-sm font-semibold">Matières</div>
          <div className="mt-1 text-xs text-zinc-500">Clique pour voir tes thèmes et cocher ton avancée.</div>
        </div>
        <Button variant="ghost" onClick={() => onNav(PAGES.dashboard)}>
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {SUBJECTS.map((s) => {
          const st = calcSubjectStats(themes, s.id);
          return (
            <button
              key={s.id}
              onClick={() => onNav(PAGES.subject, { subjectId: s.id })}
              className="text-left"
            >
              <Card className="p-6 transition hover:-translate-y-0.5 hover:shadow-[0_20px_45px_rgba(0,0,0,0.08)]">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold">{s.name}</div>
                    <div className="mt-1 text-xs text-zinc-500">
                      {st.pagesRead}/{st.pagesTotal} pages • {st.themesCount} thèmes
                    </div>
                  </div>
                  <Pill className="bg-orange-50 text-orange-700">
                    <TrendingUp className="h-3.5 w-3.5" style={{ color: ACCENT }} />
                    {st.pct}%
                  </Pill>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <div className="text-xs text-zinc-500">Temps</div>
                  <div className="text-sm font-semibold">{formatMinutes(st.timeMinutes)}</div>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-zinc-100">
                  <div
                    className="h-2 rounded-full"
                    style={{ width: `${st.pct}%`, background: ACCENT }}
                  />
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <div className="text-xs text-zinc-500">Prochain thème</div>
                  <div className="text-xs font-medium" style={{ color: ACCENT }}>
                    Ouvrir <ChevronRight className="inline h-4 w-4" />
                  </div>
                </div>
              </Card>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SubjectPage({ subjectId, themes, onOpenTheme, onNav }) {
  const subject = SUBJECTS.find((s) => s.id === subjectId);
  const items = themes.filter((t) => t.subjectId === subjectId);
  const st = calcSubjectStats(themes, subjectId);

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNav(PAGES.subjects)}
              className="rounded-2xl bg-zinc-100 px-3 py-2 text-xs text-zinc-700 hover:bg-zinc-200"
            >
              <ArrowLeft className="mr-1 inline h-4 w-4" />
              Matières
            </button>
            <Pill className="bg-zinc-50 ring-1 ring-black/5">{st.pct}%</Pill>
          </div>
          <div className="mt-3 text-2xl font-semibold tracking-tight">{subject?.name}</div>
          <div className="mt-1 text-sm text-zinc-500">
            {st.pagesRead}/{st.pagesTotal} pages lues • {formatMinutes(st.timeMinutes)}
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => onNav(PAGES.mistakes)}>
            <AlertTriangle className="h-4 w-4" />
            Erreurs
          </Button>
          <Button onClick={() => onNav(PAGES.dashboard)}>
            Dashboard <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-8">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Thèmes</div>
                <div className="text-xs text-zinc-500">Coche tes étapes et tout se met à jour.</div>
              </div>
              <Pill>
                {items.length} thèmes <ChevronRight className="h-3.5 w-3.5" />
              </Pill>
            </div>

            <div className="mt-4 space-y-3">
              {items.map((t) => {
                const p = calcThemeProgress(t);
                return (
                  <button
                    key={t.id}
                    onClick={() => onOpenTheme(t.id)}
                    className="w-full text-left"
                  >
                    <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5 transition hover:bg-white">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold">{t.title}</div>
                          <div className="mt-1 text-xs text-zinc-500">
                            {t.pages} pages • {formatMinutes(t.timeMinutes)}
                          </div>
                          <div className="mt-3">
                            <StepPills steps={t.steps} />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Pill className="bg-white ring-1 ring-black/5">{p.stepsDone}/3</Pill>
                          <ChevronRight className="h-4 w-4 text-zinc-400" />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="md:col-span-4">
          <Card className="p-6">
            <div className="text-sm font-semibold">Résumé</div>
            <div className="mt-1 text-xs text-zinc-500">Une vue claire, sans bruit.</div>
            <div className="mt-5 space-y-3">
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Pages lues</div>
                <div className="mt-1 text-xl font-semibold">{st.pagesRead}</div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Temps total</div>
                <div className="mt-1 text-xl font-semibold">{formatMinutes(st.timeMinutes)}</div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Avancement</div>
                <div className="mt-2 h-2 w-full rounded-full bg-zinc-100">
                  <div className="h-2 rounded-full" style={{ width: `${st.pct}%`, background: ACCENT }} />
                </div>
                <div className="mt-2 text-xs text-zinc-500">{st.pct}%</div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ThemePage({ themeId, themes, onUpdateTheme, onNav, onStartTimer }) {
  const theme = themes.find((t) => t.id === themeId);
  if (!theme) {
    return (
      <Card className="p-6">
        <div className="text-sm font-semibold">Thème introuvable</div>
        <Button variant="ghost" onClick={() => onNav(PAGES.dashboard)} className="mt-4">
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
      </Card>
    );
  }

  const subject = SUBJECTS.find((s) => s.id === theme.subjectId);
  const prog = calcThemeProgress(theme);

  const toggleStep = (stepId) => {
    const updated = {
      ...theme,
      steps: { ...theme.steps, [stepId]: !theme.steps?.[stepId] },
      updatedAt: Date.now(),
    };
    onUpdateTheme(updated);
  };

  const addMinutes = (mins) => {
    const updated = {
      ...theme,
      timeMinutes: Math.max(0, (theme.timeMinutes || 0) + mins),
      updatedAt: Date.now(),
    };
    onUpdateTheme(updated);
  };

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNav(PAGES.subject, { subjectId: theme.subjectId })}
              className="rounded-2xl bg-zinc-100 px-3 py-2 text-xs text-zinc-700 hover:bg-zinc-200"
            >
              <ArrowLeft className="mr-1 inline h-4 w-4" />
              {subject?.name}
            </button>
            <Pill className="bg-orange-50 text-orange-700">
              <TrendingUp className="h-3.5 w-3.5" style={{ color: ACCENT }} />
              {prog.pct}%
            </Pill>
          </div>

          <div className="mt-3 text-2xl font-semibold tracking-tight">{theme.title}</div>
          <div className="mt-1 text-sm text-zinc-500">
            {theme.pages} pages • Temps cumulé : {formatMinutes(theme.timeMinutes)}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => onStartTimer(theme.id)}>
            <Timer className="h-4 w-4" />
            Démarrer session
          </Button>
          <Button onClick={() => onNav(PAGES.dashboard)}>
            Dashboard <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-8">
          <Card className="p-6">
            <div className="text-sm font-semibold">Workflow de révision</div>
            <div className="mt-1 text-xs text-zinc-500">Lecture → Exercices → Fiche. Coche au fur et à mesure.</div>

            <div className="mt-5 grid gap-3">
              {STEPS.map((s) => {
                const done = !!theme.steps?.[s.id];
                return (
                  <div key={s.id} className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={cls(
                            "flex h-10 w-10 items-center justify-center rounded-2xl",
                            done ? "bg-orange-50" : "bg-white"
                          )}
                          style={done ? { border: `1px solid rgba(240,90,58,0.25)` } : { border: "1px solid rgba(0,0,0,0.06)" }}
                        >
                          {done ? (
                            <CheckCircle2 className="h-5 w-5" style={{ color: ACCENT }} />
                          ) : (
                            <Circle className="h-5 w-5 text-zinc-400" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-semibold">{s.label}</div>
                          <div className="text-xs text-zinc-500">
                            {s.id === "read"
                              ? "Valide quand tu as fini la lecture attentive."
                              : s.id === "practice"
                              ? "Au moins 1 exercice / cas pratique."
                              : "Fiche concise (1 page max)."}
                          </div>
                        </div>
                      </div>

                      <Button
                        variant={done ? "danger" : "primary"}
                        onClick={() => toggleStep(s.id)}
                        className="min-w-[140px]"
                      >
                        {done ? "Annuler" : "Marquer fait"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="mt-4 p-6">
            <div className="text-sm font-semibold">Ajout rapide de temps</div>
            <div className="mt-1 text-xs text-zinc-500">Pour suivre ton investissement sur ce thème.</div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="ghost" onClick={() => addMinutes(15)}>
                +15 min
              </Button>
              <Button variant="ghost" onClick={() => addMinutes(30)}>
                +30 min
              </Button>
              <Button variant="ghost" onClick={() => addMinutes(45)}>
                +45 min
              </Button>
              <Button variant="ghost" onClick={() => addMinutes(60)}>
                +1h
              </Button>
            </div>
          </Card>
        </div>

        <div className="md:col-span-4">
          <Card className="p-6">
            <div className="text-sm font-semibold">Infos</div>
            <div className="mt-1 text-xs text-zinc-500">Vue rapide.</div>

            <div className="mt-5 space-y-3">
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Matière</div>
                <div className="mt-1 text-sm font-semibold">{subject?.name}</div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Pages</div>
                <div className="mt-1 text-sm font-semibold">{theme.pages}</div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Étapes complétées</div>
                <div className="mt-2 h-2 w-full rounded-full bg-zinc-100">
                  <div className="h-2 rounded-full" style={{ width: `${prog.pct}%`, background: ACCENT }} />
                </div>
                <div className="mt-2 text-xs text-zinc-500">{prog.stepsDone}/3</div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Rappel</div>
                <div className="mt-1 text-xs text-zinc-500">
                  Termine ce thème avec : <span className="font-medium text-zinc-900">3 mini questions</span> + 1 plan.
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MistakesPage({ mistakes, onUpsertMistake, onToggleResolved, onNav }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState({
    subjectId: "fiscal",
    themeTitle: "",
    title: "",
    severity: "moyen",
    fix: "",
  });

  const list = useMemo(() => {
    return [...mistakes].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [mistakes]);

  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-sm font-semibold">Erreurs & conseils</div>
          <div className="mt-1 text-xs text-zinc-500">
            Le journal qui te fait gagner des points le jour J.
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => onNav(PAGES.dashboard)}>
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Button>
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Ajouter
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-8">
          <Card className="p-6">
            <div className="text-sm font-semibold">Journal</div>
            <div className="mt-1 text-xs text-zinc-500">Note tes pièges, et coche quand c'est corrigé.</div>

            <div className="mt-4 space-y-3">
              {list.map((m) => (
                <div key={m.id} className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <SubjectBadge subjectId={m.subjectId} />
                        <Pill className="bg-white ring-1 ring-black/5">{m.themeTitle || "Thème"}</Pill>
                        <Pill
                          className={cls(
                            m.severity === "important" ? "bg-orange-50 text-orange-700" : "bg-zinc-100"
                          )}
                        >
                          {m.severity}
                        </Pill>
                        {m.resolved ? <Pill className="bg-zinc-900 text-white">corrigée</Pill> : null}
                      </div>
                      <div className="mt-2 text-sm font-semibold">{m.title}</div>
                      <div className="mt-1 text-xs text-zinc-500">{m.fix}</div>

                      <div className="mt-3">
                        <Button
                          variant={m.resolved ? "ghost" : "primary"}
                          onClick={() => onToggleResolved(m.id)}
                        >
                          {m.resolved ? "Marquer non résolue" : "Marquer corrigée"}
                        </Button>
                      </div>
                    </div>
                    <AlertTriangle className="h-5 w-5 text-zinc-400" />
                  </div>
                </div>
              ))}

              {!list.length ? (
                <div className="text-xs text-zinc-500">Aucune erreur pour l'instant.</div>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="md:col-span-4">
          <Card className="p-6">
            <div className="text-sm font-semibold">Guidelines</div>
            <div className="mt-1 text-xs text-zinc-500">Règles simples qui font la diff.</div>
            <div className="mt-4 space-y-3">
              {[
                {
                  t: "Toujours citer le texte",
                  d: "Fais l'effort de rattacher ta réponse à un article / principe.",
                },
                {
                  t: "3 cas pratiques minimum",
                  d: "Quand tu finis un thème, fais 3 exercices rapides.",
                },
                {
                  t: "Fiche = 1 page",
                  d: "Sinon tu as refait le cours. Découpe en règles/exceptions.",
                },
              ].map((x, i) => (
                <div key={i} className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                  <div className="text-sm font-semibold">{x.t}</div>
                  <div className="mt-1 text-xs text-zinc-500">{x.d}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          >
            <motion.div
              initial={{ scale: 0.98, y: 10, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.98, y: 10, opacity: 0 }}
              className="w-full max-w-xl"
            >
              <Card className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold">Nouvelle erreur</div>
                    <div className="mt-1 text-xs text-zinc-500">Note le piège + comment éviter.</div>
                  </div>
                  <Button variant="ghost" onClick={() => setOpen(false)}>
                    Fermer
                  </Button>
                </div>

                <div className="mt-4 grid gap-3">
                  <div>
                    <div className="mb-1 text-xs text-zinc-500">Matière</div>
                    <select
                      className="w-full rounded-2xl bg-zinc-100 px-4 py-3 text-sm outline-none"
                      value={draft.subjectId}
                      onChange={(e) => setDraft((d) => ({ ...d, subjectId: e.target.value }))}
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    placeholder="Thème (optionnel)"
                    value={draft.themeTitle}
                    onChange={(e) => setDraft((d) => ({ ...d, themeTitle: e.target.value }))}
                  />
                  <Input
                    placeholder="Erreur (ex : confusion exigibilité / déductibilité)"
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  />

                  <div>
                    <div className="mb-1 text-xs text-zinc-500">Gravité</div>
                    <select
                      className="w-full rounded-2xl bg-zinc-100 px-4 py-3 text-sm outline-none"
                      value={draft.severity}
                      onChange={(e) => setDraft((d) => ({ ...d, severity: e.target.value }))}
                    >
                      <option value="faible">faible</option>
                      <option value="moyen">moyen</option>
                      <option value="important">important</option>
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 text-xs text-zinc-500">Comment éviter / corriger</div>
                    <textarea
                      className="min-h-[100px] w-full rounded-2xl bg-zinc-100 px-4 py-3 text-sm outline-none"
                      value={draft.fix}
                      onChange={(e) => setDraft((d) => ({ ...d, fix: e.target.value }))}
                      placeholder="Solution, rappel, mini règle, flashcards..."
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setOpen(false)}>
                      Annuler
                    </Button>
                    <Button
                      onClick={() => {
                        onUpsertMistake(draft);
                        setDraft({ subjectId: "fiscal", themeTitle: "", title: "", severity: "moyen", fix: "" });
                        setOpen(false);
                      }}
                      disabled={!draft.title.trim()}
                    >
                      Enregistrer
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function FriendsPage({ friendsState, onToggleFriend, onNav }) {
  const connected = friendsState.available.filter((u) => friendsState.connectedIds.includes(u.id));
  const available = friendsState.available;

  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-sm font-semibold">Collaboration</div>
          <div className="mt-1 text-xs text-zinc-500">Ajoute des amis et compare la progression (motivant).</div>
        </div>
        <Button variant="ghost" onClick={() => onNav(PAGES.dashboard)}>
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-7">
          <Card className="p-6">
            <div className="text-sm font-semibold">Mes amis</div>
            <div className="mt-1 text-xs text-zinc-500">Ceux avec qui tu révises.</div>

            <div className="mt-4 space-y-3">
              {connected.length ? (
                connected.map((u) => (
                  <div key={u.id} className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img src={u.avatar} alt="avatar" className="h-11 w-11 rounded-2xl bg-white" />
                        <div>
                          <div className="text-sm font-semibold">{u.name}</div>
                          <div className="text-xs text-zinc-500">{u.email}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Pill className="bg-white ring-1 ring-black/5">{u.progress.globalPct}%</Pill>
                        <Pill className="bg-white ring-1 ring-black/5">{u.progress.weeklyHours}h/semaine</Pill>
                        <Button variant="ghost" onClick={() => onToggleFriend(u.id)}>
                          Retirer
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-zinc-500">Aucun ami ajouté. Ajoute quelqu'un à droite.</div>
              )}
            </div>
          </Card>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <MiniStat
              title="Top motiv"
              value={connected.length ? connected.sort((a, b) => b.progress.globalPct - a.progress.globalPct)[0].name : "—"}
              hint="Progression la plus avancée"
              icon={Users}
            />
            <MiniStat
              title="Meilleur rythme"
              value={connected.length ? `${connected.sort((a, b) => b.progress.weeklyHours - a.progress.weeklyHours)[0].progress.weeklyHours}h/sem` : "—"}
              hint="Heures/semaine"
              icon={TrendingUp}
            />
          </div>
        </div>

        <div className="md:col-span-5">
          <Card className="p-6">
            <div className="text-sm font-semibold">Ajouter des amis</div>
            <div className="mt-1 text-xs text-zinc-500">Démo : sélectionne un profil.</div>

            <div className="mt-4 space-y-3">
              {available.map((u) => {
                const is = friendsState.connectedIds.includes(u.id);
                return (
                  <div key={u.id} className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img src={u.avatar} alt="avatar" className="h-11 w-11 rounded-2xl bg-white" />
                        <div>
                          <div className="text-sm font-semibold">{u.name}</div>
                          <div className="text-xs text-zinc-500">{u.progress.globalPct}% • {u.progress.top}</div>
                        </div>
                      </div>
                      <Button variant={is ? "danger" : "primary"} onClick={() => onToggleFriend(u.id)}>
                        {is ? "Enlever" : "Ajouter"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ProfilePage({ user, onUpdateProfile, onResetAll, onNav }) {
  const [name, setName] = useState(user.name);
  const [avatar, setAvatar] = useState(user.avatar);

  useEffect(() => {
    setName(user.name);
    setAvatar(user.avatar);
  }, [user]);

  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <div className="text-sm font-semibold">Profil</div>
          <div className="mt-1 text-xs text-zinc-500">Personnalise ton espace.</div>
        </div>
        <Button variant="ghost" onClick={() => onNav(PAGES.dashboard)}>
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-12">
        <div className="md:col-span-7">
          <Card className="p-6">
            <div className="flex items-center gap-4">
              <img src={avatar} alt="avatar" className="h-16 w-16 rounded-3xl bg-zinc-100" />
              <div>
                <div className="text-lg font-semibold">{user.name}</div>
                <div className="text-sm text-zinc-500">{user.email}</div>
              </div>
            </div>

            <Divider />

            <div className="mt-5 grid gap-3">
              <div>
                <div className="mb-1 text-xs text-zinc-500">Nom</div>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom" icon={User} />
              </div>
              <div>
                <div className="mb-1 text-xs text-zinc-500">Avatar (URL)</div>
                <Input value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="URL" icon={Settings} />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => onNav(PAGES.dashboard)}>
                  Annuler
                </Button>
                <Button
                  onClick={() => {
                    onUpdateProfile({ name, avatar });
                  }}
                >
                  Sauvegarder
                </Button>
              </div>
            </div>
          </Card>

          <Card className="mt-4 p-6">
            <div className="text-sm font-semibold">Réinitialiser</div>
            <div className="mt-1 text-xs text-zinc-500">
              Si tu veux repartir de zéro (thèmes, erreurs, activité).
            </div>
            <div className="mt-4">
              <Button variant="danger" onClick={onResetAll}>
                Tout réinitialiser
              </Button>
            </div>
          </Card>
        </div>

        <div className="md:col-span-5">
          <Card className="p-6">
            <div className="text-sm font-semibold">Objectif</div>
            <div className="mt-1 text-xs text-zinc-500">Ton plan jusqu'au jour J.</div>

            <div className="mt-4 space-y-3">
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Examen</div>
                <div className="mt-1 text-sm font-semibold">CRFPA — Septembre 2026</div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Stratégie</div>
                <div className="mt-1 text-xs text-zinc-500">
                  1) Lire • 2) Exos • 3) Fiche. Répéter.
                </div>
              </div>
              <div className="rounded-3xl bg-zinc-50 p-4 ring-1 ring-black/5">
                <div className="text-xs text-zinc-500">Règle d'or</div>
                <div className="mt-1 text-xs text-zinc-500">
                  Progression quotidienne &gt; sessions rares parfaites.
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

// -----------------------------
// Focus Timer modal
// -----------------------------

function FocusTimerModal({ open, onClose, theme, onCommit }) {
  const [mins, setMins] = useState(45);
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(45 * 60);
  const tickRef = useRef(null);

  useEffect(() => {
    if (open) {
      setRunning(false);
      setMins(45);
      setRemaining(45 * 60);
    }
  }, [open]);

  useEffect(() => {
    if (!running) return;
    tickRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(tickRef.current);
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(tickRef.current);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    if (remaining <= 0) {
      setRunning(false);
    }
  }, [remaining, running]);

  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;

  const setPreset = (m) => {
    setMins(m);
    setRemaining(m * 60);
    setRunning(false);
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
        >
          <motion.div
            initial={{ scale: 0.98, y: 10, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.98, y: 10, opacity: 0 }}
            className="w-full max-w-xl"
          >
            <Card className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold">Session focus</div>
                  <div className="mt-1 text-xs text-zinc-500">
                    {theme ? (
                      <>
                        Thème : <span className="font-medium text-zinc-900">{theme.title}</span>
                      </>
                    ) : (
                      "Choisis un thème ensuite."
                    )}
                  </div>
                </div>
                <Button variant="ghost" onClick={onClose}>
                  Fermer
                </Button>
              </div>

              <div className="mt-5 rounded-3xl bg-zinc-50 p-6 ring-1 ring-black/5">
                <div className="text-center">
                  <div className="text-xs text-zinc-500">Temps restant</div>
                  <div className="mt-2 text-5xl font-semibold tracking-tight">
                    {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
                  </div>
                  <div className="mt-2 text-xs text-zinc-500">Objectif : {mins} minutes</div>
                </div>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {[25, 45, 60].map((m) => (
                    <Button key={m} variant="ghost" onClick={() => setPreset(m)}>
                      {m} min
                    </Button>
                  ))}
                </div>

                <div className="mt-5 flex justify-center gap-2">
                  <Button
                    onClick={() => setRunning((r) => !r)}
                    className="min-w-[160px]"
                  >
                    <Timer className="h-4 w-4" />
                    {running ? "Pause" : "Start"}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setRunning(false);
                      setRemaining(mins * 60);
                    }}
                  >
                    Reset
                  </Button>
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>
                  Plus tard
                </Button>
                <Button
                  onClick={() => {
                    const spent = Math.max(0, mins - Math.ceil(remaining / 60));
                    onCommit(spent);
                    onClose();
                  }}
                >
                  Enregistrer {mins} min
                </Button>
              </div>
            </Card>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

// -----------------------------
// Main App
// -----------------------------

export default function App() {
  const [page, setPage] = useState(PAGES.login);
  const [pageParams, setPageParams] = useState({});

  const [themes, setThemes] = useState([]);
  const [mistakes, setMistakes] = useState([]);
  const [activity, setActivity] = useState({ dailyPages: {}, dailyMinutes: {} });
  const [friendsState, setFriendsState] = useState({ available: [], connectedIds: [] });

  const [user, setUser] = useState(null);

  const [toast, setToast] = useState({ show: false, title: "", subtitle: "" });

  const [timerOpen, setTimerOpen] = useState(false);
  const [timerThemeId, setTimerThemeId] = useState(null);

  // bootstrap
  useEffect(() => {
    const t = loadThemes();
    const m = loadMistakes();
    const a = loadActivity();
    const f = loadFriends();
    setThemes(t);
    setMistakes(m);
    setActivity(a);
    setFriendsState(f);

    // ensure demo user exists
    const users = loadUsers();
    const demoEmail = "habib@crfpa.app";
    if (!users.some((u) => u.email === demoEmail)) {
      users.push({
        id: "u_demo_self",
        name: "Habib",
        email: demoEmail,
        password: "demo",
        avatar: "https://api.dicebear.com/8.x/lorelei/svg?seed=Habib",
        createdAt: Date.now(),
      });
      saveUsers(users);
    }

    const sess = getSession();
    if (sess?.userId) {
      const u = loadUsers().find((x) => x.id === sess.userId);
      if (u) {
        setUser(u);
        setPage(PAGES.dashboard);
      }
    }
  }, []);

  const nav = (next, params = {}) => {
    setPage(next);
    setPageParams(params);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showToast = (title, subtitle) => {
    setToast({ show: true, title, subtitle });
    setTimeout(() => setToast((t) => ({ ...t, show: false })), 2200);
  };

  const login = ({ email, password }) => {
    const users = loadUsers();
    const u = users.find((x) => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
    if (!u) {
      showToast("Connexion refusée", "Vérifie ton email / mot de passe.");
      return;
    }
    setUser(u);
    setSession({ userId: u.id });
    nav(PAGES.dashboard);
    showToast("Connecté", "Bienvenue sur ton dashboard CRFPA.");
  };

  const signup = ({ name, email, password }) => {
    const users = loadUsers();
    const exists = users.some((u) => u.email.toLowerCase() === email.toLowerCase());
    if (exists) {
      showToast("Email déjà utilisé", "Essaie de te connecter.");
      return;
    }
    const u = {
      id: uid("u"),
      name: name || "Utilisateur",
      email,
      password,
      avatar: `https://api.dicebear.com/8.x/lorelei/svg?seed=${encodeURIComponent(name || "User")}`,
      createdAt: Date.now(),
    };
    users.push(u);
    saveUsers(users);
    setUser(u);
    setSession({ userId: u.id });
    nav(PAGES.dashboard);
    showToast("Compte créé", "Tu peux commencer tes révisions.");
  };

  const logout = () => {
    clearSession();
    setUser(null);
    nav(PAGES.login);
  };

  const openTheme = (id) => {
    nav(PAGES.theme, { themeId: id });
  };

  const updateTheme = (updated) => {
    setThemes((prev) => {
      const next = prev.map((t) => (t.id === updated.id ? updated : t));
      saveThemes(next);
      return next;
    });

    // update activity (pages read + minutes today) — only when a step is toggled to true
    // we approximate: when read becomes true, count pages; when any step becomes true, add a small default
    const before = themes.find((t) => t.id === updated.id);
    if (before) {
      const iso = todayISO();
      const a = { ...activity, dailyPages: { ...activity.dailyPages }, dailyMinutes: { ...activity.dailyMinutes } };
      // detect newly completed read
      if (!before.steps.read && updated.steps.read) {
        a.dailyPages[iso] = (a.dailyPages[iso] || 0) + (updated.pages || 0);
      }
      // detect time difference is handled elsewhere; here we do nothing.
      setActivity(a);
      saveActivity(a);
    }

    showToast("Mise à jour", "Progression enregistrée.");
  };

  const startTimer = (themeId) => {
    setTimerThemeId(themeId || null);
    setTimerOpen(true);
  };

  const commitTimer = (spentMinutes) => {
    const iso = todayISO();
    const a = { ...activity, dailyPages: { ...activity.dailyPages }, dailyMinutes: { ...activity.dailyMinutes } };
    a.dailyMinutes[iso] = (a.dailyMinutes[iso] || 0) + Math.max(0, spentMinutes);
    setActivity(a);
    saveActivity(a);

    if (timerThemeId) {
      const th = themes.find((t) => t.id === timerThemeId);
      if (th) {
        const updated = { ...th, timeMinutes: (th.timeMinutes || 0) + Math.max(0, spentMinutes), updatedAt: Date.now() };
        setThemes((prev) => {
          const next = prev.map((t) => (t.id === updated.id ? updated : t));
          saveThemes(next);
          return next;
        });
      }
    }

    showToast("Session enregistrée", `${spentMinutes} min ajoutées.`);
  };

  const upsertMistake = (draft) => {
    const m = {
      id: uid("mist"),
      subjectId: draft.subjectId,
      themeTitle: draft.themeTitle,
      title: draft.title,
      severity: draft.severity,
      fix: draft.fix,
      resolved: false,
      createdAt: Date.now(),
    };
    setMistakes((prev) => {
      const next = [m, ...prev];
      saveMistakes(next);
      return next;
    });
    showToast("Erreur ajoutée", "Parfait : tu ne la referas plus.");
  };

  const toggleResolved = (id) => {
    setMistakes((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, resolved: !m.resolved } : m));
      saveMistakes(next);
      return next;
    });
  };

  const toggleFriend = (id) => {
    setFriendsState((prev) => {
      const is = prev.connectedIds.includes(id);
      const next = {
        ...prev,
        connectedIds: is ? prev.connectedIds.filter((x) => x !== id) : [...prev.connectedIds, id],
      };
      saveFriends(next);
      return next;
    });
  };

  const updateProfile = ({ name, avatar }) => {
    if (!user) return;
    const users = loadUsers();
    const nextUsers = users.map((u) => (u.id === user.id ? { ...u, name, avatar } : u));
    saveUsers(nextUsers);
    const updated = nextUsers.find((u) => u.id === user.id);
    setUser(updated);
    showToast("Profil mis à jour", "C'est enregistré.");
  };

  const resetAll = () => {
    // reset data except user session
    const seedT = createSeedCourse();
    const seedM = [];
    const seedA = { dailyPages: { [todayISO()]: 0 }, dailyMinutes: { [todayISO()]: 0 } };
    const seedF = { available: seedFriends(), connectedIds: [] };

    setThemes(seedT);
    setMistakes(seedM);
    setActivity(seedA);
    setFriendsState(seedF);

    saveThemes(seedT);
    saveMistakes(seedM);
    saveActivity(seedA);
    saveFriends(seedF);

    showToast("Réinitialisé", "Tu es reparti de zéro.");
    nav(PAGES.dashboard);
  };

  const activeForNav = useMemo(() => {
    if ([PAGES.subject, PAGES.theme].includes(page)) return PAGES.subjects;
    return page;
  }, [page]);

  const timerTheme = useMemo(() => {
    if (!timerThemeId) return null;
    return themes.find((t) => t.id === timerThemeId) || null;
  }, [timerThemeId, themes]);

  // ROUTER
  if (!user) {
    if (page === PAGES.signup) {
      return <SignupPage onSignup={signup} onGoLogin={() => nav(PAGES.login)} />;
    }
    return <LoginPage onLogin={login} onGoSignup={() => nav(PAGES.signup)} />;
  }

  return (
    <Shell>
      <TopBar user={user} onNav={nav} onLogout={logout} />

      <div className="grid gap-4 md:grid-cols-[270px_1fr]">
        <SideNav active={activeForNav} onNav={nav} />

        <div>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${page}_${JSON.stringify(pageParams)}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.18 }}
            >
              {page === PAGES.dashboard ? (
                <DashboardPage
                  themes={themes}
                  mistakes={mistakes}
                  activity={activity}
                  onOpenTheme={openTheme}
                  onNav={nav}
                  onStartTimer={startTimer}
                />
              ) : null}

              {page === PAGES.subjects ? <SubjectsPage themes={themes} onNav={nav} /> : null}

              {page === PAGES.subject ? (
                <SubjectPage
                  subjectId={pageParams.subjectId}
                  themes={themes}
                  onOpenTheme={openTheme}
                  onNav={nav}
                />
              ) : null}

              {page === PAGES.theme ? (
                <ThemePage
                  themeId={pageParams.themeId}
                  themes={themes}
                  onUpdateTheme={updateTheme}
                  onNav={nav}
                  onStartTimer={startTimer}
                />
              ) : null}

              {page === PAGES.mistakes ? (
                <MistakesPage
                  mistakes={mistakes}
                  onUpsertMistake={upsertMistake}
                  onToggleResolved={toggleResolved}
                  onNav={nav}
                />
              ) : null}

              {page === PAGES.friends ? (
                <FriendsPage
                  friendsState={friendsState}
                  onToggleFriend={toggleFriend}
                  onNav={nav}
                />
              ) : null}

              {page === PAGES.profile ? (
                <ProfilePage
                  user={user}
                  onUpdateProfile={updateProfile}
                  onResetAll={resetAll}
                  onNav={nav}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <MobileNav active={activeForNav} onNav={nav} />

      <FocusTimerModal
        open={timerOpen}
        onClose={() => setTimerOpen(false)}
        theme={timerTheme}
        onCommit={commitTimer}
      />

      <Toast
        show={toast.show}
        title={toast.title}
        subtitle={toast.subtitle}
        onClose={() => setToast((t) => ({ ...t, show: false }))}
      />

      <div className="pb-24 md:pb-0" />
    </Shell>
  );
}
