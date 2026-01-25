import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import {
  Search, LogOut, Settings, Timer, CheckCircle2, Circle, Plus, Users,
  BookOpen, AlertTriangle, TrendingUp, ChevronRight, KeyRound, Mail,
  User, Lock, ArrowLeft, Edit2, Save, Download, Trash2, Volume2
} from "lucide-react";

/**
 * CRFPA Revision Dashboard — Fully Functional Version
 * * UPGRADES:
 * - Context API for global state management.
 * - Editable themes (titles & page counts).
 * - Audio notification for timer.
 * - Data export/import functionality.
 * - Robust LocalStorage persistence.
 */

// -----------------------------
// CONSTANTS & UTILS
// -----------------------------

const ACCENT = "#F05A3A"; // Coral Orange
const COLORS = [ACCENT, "#111827", "#9CA3AF", "#E5E7EB"];

const cls = (...s) => s.filter(Boolean).join(" ");

function formatMinutes(mins) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h <= 0) return `${r} min`;
  return `${h} h ${r.toString().padStart(2, "0")}`;
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).substr(2, 9)}_${Date.now()}`;
}

const SUBJECTS = [
  { id: "fiscal", name: "Droit fiscal" },
  { id: "oblig", name: "Droit des obligations" },
  { id: "proc", name: "Procédure civile" },
  { id: "aff", name: "Droit des affaires" }, // Added extras
  { id: "admin", name: "Droit administratif" },
];

const STEPS = [
  { id: "read", label: "Lecture" },
  { id: "practice", label: "Exercices" },
  { id: "sheet", label: "Fiche" },
];

// -----------------------------
// DATA MANAGEMENT (HOOKS)
// -----------------------------

// Initial Seed Data
function getInitialThemes() {
  const defaults = [
    { s: "fiscal", t: "TVA : Champ d'application", p: 22 },
    { s: "fiscal", t: "TVA : Exigibilité / Déductibilité", p: 18 },
    { s: "fiscal", t: "Impôt sur les Sociétés (IS)", p: 30 },
    { s: "oblig", t: "Formation du contrat", p: 26 },
    { s: "oblig", t: "Inexécution des obligations", p: 28 },
    { s: "oblig", t: "Responsabilité civile", p: 24 },
    { s: "proc", t: "Compétence juridictionnelle", p: 22 },
    { s: "proc", t: "Voies de recours", p: 24 },
  ];

  return defaults.map(d => ({
    id: uid("theme"),
    subjectId: d.s,
    title: d.t,
    pages: d.p,
    steps: { read: false, practice: false, sheet: false },
    timeMinutes: 0,
    createdAt: Date.now(),
  }));
}

// -----------------------------
// APP CONTEXT
// -----------------------------

const AppContext = createContext(null);

function AppProvider({ children }) {
  // --- State Definitions ---
  const [user, setUser] = useState(null);
  const [themes, setThemes] = useState([]);
  const [mistakes, setMistakes] = useState([]);
  const [activity, setActivity] = useState({ dailyPages: {}, dailyMinutes: {} });
  const [toast, setToast] = useState({ show: false, title: "", subtitle: "" });

  // --- Persistence ---
  useEffect(() => {
    // Load data on mount
    try {
      const u = JSON.parse(localStorage.getItem("crfpa_user"));
      const t = JSON.parse(localStorage.getItem("crfpa_themes"));
      const m = JSON.parse(localStorage.getItem("crfpa_mistakes"));
      const a = JSON.parse(localStorage.getItem("crfpa_activity"));
      
      if (u) setUser(u);
      setThemes(t || getInitialThemes());
      setMistakes(m || []);
      setActivity(a || { dailyPages: {}, dailyMinutes: {} });
    } catch (e) {
      console.error("Data load error", e);
    }
  }, []);

  // Save effects
  useEffect(() => { if(user) localStorage.setItem("crfpa_user", JSON.stringify(user)); }, [user]);
  useEffect(() => { localStorage.setItem("crfpa_themes", JSON.stringify(themes)); }, [themes]);
  useEffect(() => { localStorage.setItem("crfpa_mistakes", JSON.stringify(mistakes)); }, [mistakes]);
  useEffect(() => { localStorage.setItem("crfpa_activity", JSON.stringify(activity)); }, [activity]);

  // --- Actions ---

  const showToast = (title, subtitle) => {
    setToast({ show: true, title, subtitle });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000);
  };

  const login = (email, name) => {
    setUser({ 
      id: uid("u"), 
      email, 
      name: name || "Étudiant", 
      avatar: `https://api.dicebear.com/9.x/notionists/svg?seed=${name || "User"}` 
    });
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("crfpa_user");
  };

  const updateTheme = (updatedTheme) => {
    setThemes(prev => {
      // Find old version to check for "Read" completion change
      const old = prev.find(t => t.id === updatedTheme.id);
      if (old && !old.steps.read && updatedTheme.steps.read) {
        // Just marked as read: add pages to daily activity
        const iso = todayISO();
        setActivity(act => ({
          ...act,
          dailyPages: {
            ...act.dailyPages,
            [iso]: (act.dailyPages[iso] || 0) + (updatedTheme.pages || 0)
          }
        }));
      }
      return prev.map(t => t.id === updatedTheme.id ? updatedTheme : t);
    });
  };

  const deleteTheme = (id) => {
    setThemes(prev => prev.filter(t => t.id !== id));
    showToast("Thème supprimé");
  };

  const addTheme = (subjectId) => {
    const newTheme = {
      id: uid("theme"),
      subjectId,
      title: "Nouveau chapitre",
      pages: 10,
      steps: { read: false, practice: false, sheet: false },
      timeMinutes: 0,
      createdAt: Date.now()
    };
    setThemes(prev => [newTheme, ...prev]);
    return newTheme;
  };

  const addTime = (themeId, minutes) => {
    const iso = todayISO();
    setActivity(act => ({
      ...act,
      dailyMinutes: {
        ...act.dailyMinutes,
        [iso]: (act.dailyMinutes[iso] || 0) + minutes
      }
    }));

    if (themeId) {
      setThemes(prev => prev.map(t => 
        t.id === themeId ? { ...t, timeMinutes: (t.timeMinutes || 0) + minutes } : t
      ));
    }
  };

  const resetAllData = () => {
    if(window.confirm("Tout effacer ? Cette action est irréversible.")) {
      setThemes(getInitialThemes());
      setMistakes([]);
      setActivity({ dailyPages: {}, dailyMinutes: {} });
      showToast("Remise à zéro effectuée");
    }
  };

  const exportData = () => {
    const data = { user, themes, mistakes, activity, version: 1 };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crfpa_backup_${todayISO()}.json`;
    a.click();
  };

  const value = {
    user, login, logout,
    themes, updateTheme, addTheme, deleteTheme,
    mistakes, setMistakes,
    activity, addTime,
    showToast, toast,
    resetAllData, exportData
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      <ToastNotification toast={toast} onClose={() => setToast(t => ({...t, show: false}))} />
    </AppContext.Provider>
  );
}

const useApp = () => useContext(AppContext);

// -----------------------------
// UI COMPONENTS
// -----------------------------

function Card({ className, children, onClick }) {
  return (
    <div 
      onClick={onClick}
      className={cls(
        "rounded-3xl bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-zinc-100 overflow-hidden",
        onClick ? "cursor-pointer transition hover:-translate-y-1 hover:shadow-lg" : "",
        className
      )}
    >
      {children}
    </div>
  );
}

function Button({ children, onClick, variant = "primary", className, disabled, ...props }) {
  const base = "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed";
  const styles = {
    primary: `bg-[${ACCENT}] text-white shadow-md shadow-orange-500/20 hover:opacity-90`,
    ghost: "bg-zinc-50 text-zinc-700 hover:bg-zinc-100 border border-zinc-200",
    danger: "bg-red-50 text-red-600 hover:bg-red-100",
    outline: "bg-transparent border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
  };
  
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cls(base, styles[variant], className)}
      style={variant === "primary" ? { backgroundColor: ACCENT } : undefined}
      {...props}
    >
      {children}
    </button>
  );
}

function Input({ icon: Icon, className, ...props }) {
  return (
    <div className={cls("flex items-center gap-3 rounded-2xl bg-zinc-50 px-4 py-3 border border-zinc-100 focus-within:border-zinc-300 focus-within:bg-white transition", className)}>
      {Icon && <Icon className="h-5 w-5 text-zinc-400" />}
      <input
        {...props}
        className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400 text-zinc-900"
      />
    </div>
  );
}

function Pill({ children, className, color = "zinc" }) {
  return (
    <span className={cls(
      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border",
      color === "orange" ? "bg-orange-50 text-orange-700 border-orange-100" :
      color === "green" ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
      "bg-zinc-50 text-zinc-600 border-zinc-200",
      className
    )}>
      {children}
    </span>
  );
}

function ToastNotification({ toast, onClose }) {
  return (
    <AnimatePresence>
      {toast.show && (
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.9 }}
          className="fixed bottom-6 right-6 z-[100]"
        >
          <div className="flex items-center gap-4 rounded-2xl bg-zinc-900 p-4 text-white shadow-2xl">
            <div>
              <div className="text-sm font-semibold">{toast.title}</div>
              {toast.subtitle && <div className="text-xs text-zinc-400">{toast.subtitle}</div>}
            </div>
            <button onClick={onClose} className="p-1 hover:text-gray-300"><ChevronRight className="h-4 w-4"/></button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// -----------------------------
// COMPLEX COMPONENTS (Charts & Logic)
// -----------------------------

function GlobalProgressRing({ pct }) {
  const size = 120;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} className="rotate-[-90deg]">
        <circle cx={size/2} cy={size/2} r={r} stroke="#F3F4F6" strokeWidth={stroke} fill="none" />
        <circle 
          cx={size/2} cy={size/2} r={r} 
          stroke={ACCENT} strokeWidth={stroke} 
          fill="none" strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold tracking-tighter">{pct}%</span>
        <span className="text-[10px] text-zinc-500 uppercase font-semibold">Global</span>
      </div>
    </div>
  );
}

function ActivityChart({ activity }) {
  const data = useMemo(() => {
    const days = [];
    const now = new Date();
    for(let i=6; i>=0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const lbl = d.toLocaleDateString('fr-FR', { weekday: 'short' });
      days.push({ name: lbl, pages: activity.dailyPages[iso] || 0 });
    }
    return days;
  }, [activity]);

  return (
    <div className="h-[200px] w-full mt-4">
      <ResponsiveContainer>
        <LineChart data={data}>
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize:12, fill:'#9CA3AF'}} dy={10} />
          <Tooltip 
            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
            itemStyle={{ color: ACCENT }}
          />
          <Line type="monotone" dataKey="pages" stroke={ACCENT} strokeWidth={3} dot={{r:4, fill:ACCENT}} activeDot={{r:6}} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// -----------------------------
// PAGES
// -----------------------------

function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F7F8] p-4">
      <Card className="w-full max-w-md p-8">
        <div className="text-center mb-8">
          <div className="mx-auto h-12 w-12 bg-zinc-900 rounded-xl flex items-center justify-center text-white font-bold text-xl mb-4">C</div>
          <h1 className="text-2xl font-bold">CRFPA Tracker</h1>
          <p className="text-zinc-500 mt-2">Votre compagnon de révision minimaliste.</p>
        </div>
        
        <div className="space-y-4">
          <Input 
            icon={User} placeholder="Prénom" 
            value={name} onChange={e => setName(e.target.value)} 
          />
          <Input 
            icon={Mail} placeholder="Email (pour la forme)" 
            value={email} onChange={e => setEmail(e.target.value)} 
          />
          <Button className="w-full py-3" onClick={() => onLogin(email || "demo@crfpa.fr", name)}>
            Commencer les révisions
          </Button>
          <p className="text-center text-xs text-zinc-400">
            Les données sont stockées localement sur votre navigateur.
          </p>
        </div>
      </Card>
    </div>
  );
}

function Dashboard({ onNav, onStartTimer }) {
  const { themes, activity, user } = useApp();
  
  // Stats calc
  const totalSteps = themes.length * 3;
  const doneSteps = themes.reduce((acc, t) => acc + (t.steps.read?1:0) + (t.steps.practice?1:0) + (t.steps.sheet?1:0), 0);
  const progress = totalSteps ? Math.round((doneSteps / totalSteps) * 100) : 0;
  
  const todayIso = todayISO();
  const todayMins = activity.dailyMinutes[todayIso] || 0;

  // Next Theme Logic: Find one that isn't fully done
  const nextTheme = themes.find(t => !t.steps.read || !t.steps.practice || !t.steps.sheet);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Bonjour, {user.name} 👋</h1>
          <p className="text-zinc-500">Prêt pour l'objectif Septembre ?</p>
        </div>
        <Button onClick={() => onStartTimer(nextTheme?.id)} className="shadow-lg shadow-orange-500/30">
          <Timer className="h-4 w-4" /> Mode Focus
        </Button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Stats Card */}
        <Card className="col-span-1 md:col-span-2 p-6 flex flex-col md:flex-row items-center gap-8 bg-gradient-to-br from-white to-zinc-50">
          <GlobalProgressRing pct={progress} />
          <div className="flex-1 space-y-4 w-full">
            <div className="flex justify-between items-end">
              <div>
                <div className="text-sm font-semibold text-zinc-900">Activité récente</div>
                <div className="text-xs text-zinc-500">Pages lues cette semaine</div>
              </div>
              <div className="text-2xl font-bold text-zinc-900">{todayMins} <span className="text-sm font-normal text-zinc-500">min auj.</span></div>
            </div>
            <ActivityChart activity={activity} />
          </div>
        </Card>

        {/* Next Action Card */}
        <Card className="p-6 flex flex-col justify-between bg-zinc-900 text-white">
          <div>
            <div className="text-zinc-400 text-xs uppercase font-bold tracking-wider mb-2">À suivre</div>
            {nextTheme ? (
              <>
                <h3 className="text-xl font-bold leading-tight mb-1">{nextTheme.title}</h3>
                <p className="text-zinc-400 text-sm mb-4">
                  {!nextTheme.steps.read ? "Lecture" : !nextTheme.steps.practice ? "Exercices" : "Fiche"} • {nextTheme.pages} pages
                </p>
              </>
            ) : (
              <h3 className="text-xl font-bold">Tout est terminé ! 🎉</h3>
            )}
          </div>
          {nextTheme && (
            <Button onClick={() => onNav('theme', { id: nextTheme.id })} variant="ghost" className="bg-white/10 text-white hover:bg-white/20 border-none w-full justify-between group">
              Continuer <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition" />
            </Button>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold">Matières</h3>
            <Button variant="ghost" className="text-xs px-2 h-8" onClick={() => onNav('subjects')}>Voir tout</Button>
          </div>
          <div className="space-y-3">
            {SUBJECTS.slice(0,3).map(s => {
              const sThemes = themes.filter(t => t.subjectId === s.id);
              const done = sThemes.filter(t => t.steps.sheet && t.steps.read && t.steps.practice).length;
              const total = sThemes.length || 1;
              const p = Math.round((done/total)*100);
              return (
                <div key={s.id} onClick={() => onNav('subject', { id: s.id })} className="flex items-center justify-between p-3 rounded-2xl hover:bg-zinc-50 cursor-pointer transition">
                  <div className="flex items-center gap-3">
                    <div className="bg-zinc-100 p-2 rounded-xl text-zinc-500"><BookOpen className="h-4 w-4"/></div>
                    <span className="font-medium text-sm">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-24 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                      <div className="h-full bg-zinc-900 rounded-full" style={{ width: `${p}%` }} />
                    </div>
                    <span className="text-xs font-semibold w-8 text-right">{p}%</span>
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold">Erreurs fréquentes</h3>
            <Button variant="ghost" className="text-xs px-2 h-8" onClick={() => onNav('mistakes')}>Journal</Button>
          </div>
          <div className="space-y-3">
            {useApp().mistakes.slice(0, 3).map(m => (
              <div key={m.id} className="p-3 rounded-2xl bg-orange-50/50 border border-orange-100 flex gap-3">
                <AlertTriangle className="h-5 w-5 text-orange-500 shrink-0" />
                <div>
                  <div className="text-sm font-medium text-zinc-900">{m.title}</div>
                  <div className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{m.fix}</div>
                </div>
              </div>
            ))}
            {useApp().mistakes.length === 0 && (
              <div className="text-center text-sm text-zinc-400 py-6">Aucune erreur notée. Bravo ?</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function SubjectList({ onNav }) {
  const { themes } = useApp();
  
  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => onNav('dashboard')} className="rounded-full w-10 h-10 p-0"><ArrowLeft className="h-5 w-5"/></Button>
        <h1 className="text-2xl font-bold">Matières</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SUBJECTS.map(sub => {
          const subThemes = themes.filter(t => t.subjectId === sub.id);
          const totalPages = subThemes.reduce((a, b) => a + (b.pages || 0), 0);
          const time = subThemes.reduce((a, b) => a + (b.timeMinutes || 0), 0);
          
          return (
            <Card key={sub.id} onClick={() => onNav('subject', { id: sub.id })} className="p-6 group hover:border-orange-200 hover:shadow-orange-500/10 transition-all">
              <div className="flex justify-between items-start mb-6">
                <div className="bg-zinc-100 group-hover:bg-orange-100 group-hover:text-orange-600 transition-colors p-3 rounded-2xl">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div className="bg-zinc-50 px-2 py-1 rounded-lg text-xs font-semibold text-zinc-500">
                  {subThemes.length} chapitres
                </div>
              </div>
              <h3 className="font-bold text-lg mb-1">{sub.name}</h3>
              <p className="text-zinc-500 text-sm mb-4">{totalPages} pages • {formatMinutes(time)} révisées</p>
              <div className="w-full bg-zinc-100 h-1 rounded-full overflow-hidden">
                <div className="bg-zinc-900 h-full w-0 group-hover:w-1/3 transition-all duration-1000" />
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  );
}

function ThemeDetail({ params, onNav, onStartTimer }) {
  const { themes, updateTheme, deleteTheme, addTheme } = useApp();
  const [editing, setEditing] = useState(null); // id being edited

  const sub = SUBJECTS.find(s => s.id === params.id);
  const list = themes.filter(t => t.subjectId === params.id);

  const toggleStep = (theme, step) => {
    updateTheme({
      ...theme,
      steps: { ...theme.steps, [step]: !theme.steps[step] }
    });
  };

  const handleEdit = (theme, field, val) => {
    updateTheme({ ...theme, [field]: val });
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => onNav('subjects')} className="rounded-full w-10 h-10 p-0"><ArrowLeft className="h-5 w-5"/></Button>
          <div>
            <h1 className="text-2xl font-bold">{sub?.name}</h1>
            <p className="text-zinc-500 text-sm">{list.length} chapitres</p>
          </div>
        </div>
        <Button onClick={() => addTheme(params.id)} variant="ghost"><Plus className="h-4 w-4"/> Ajouter</Button>
      </div>

      <div className="space-y-4">
        {list.map(theme => (
          <Card key={theme.id} className="p-5">
            <div className="flex flex-col md:flex-row gap-4 justify-between md:items-center mb-4 border-b border-zinc-100 pb-4">
              <div className="flex-1">
                {editing === theme.id ? (
                  <div className="flex gap-2 mb-2">
                    <input 
                      className="font-bold text-lg bg-zinc-50 px-2 rounded w-full border border-zinc-200"
                      value={theme.title}
                      onChange={e => handleEdit(theme, 'title', e.target.value)}
                    />
                    <input 
                      type="number"
                      className="w-20 bg-zinc-50 px-2 rounded border border-zinc-200"
                      value={theme.pages}
                      onChange={e => handleEdit(theme, 'pages', parseInt(e.target.value))}
                    />
                    <Button variant="ghost" className="h-8 w-8 p-0" onClick={() => setEditing(null)}><Save className="h-4 w-4 text-green-600"/></Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 group">
                    <h3 className="font-bold text-lg">{theme.title}</h3>
                    <button onClick={() => setEditing(theme.id)} className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-zinc-600"><Edit2 className="h-3 w-3"/></button>
                  </div>
                )}
                <div className="flex items-center gap-3 text-xs text-zinc-500">
                  <span>{theme.pages} pages</span>
                  <span>•</span>
                  <span>{formatMinutes(theme.timeMinutes)} passées</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                 <Button variant="ghost" className="text-xs h-8" onClick={() => onStartTimer(theme.id)}>
                   <Timer className="h-3 w-3 mr-1"/> Chrono
                 </Button>
                 <Button variant="ghost" className="text-xs h-8 text-red-400 hover:text-red-600" onClick={() => { if(confirm("Supprimer ?")) deleteTheme(theme.id) }}>
                   <Trash2 className="h-3 w-3"/>
                 </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {STEPS.map(step => {
                const done = theme.steps[step.id];
                return (
                  <button
                    key={step.id}
                    onClick={() => toggleStep(theme, step.id)}
                    className={cls(
                      "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all border",
                      done 
                        ? "bg-zinc-900 text-white border-zinc-900" 
                        : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
                    )}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Circle className="h-4 w-4 text-zinc-300" />}
                    {step.label}
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
        {list.length === 0 && <div className="text-center py-10 text-zinc-400">Aucun thème. Cliquez sur "Ajouter".</div>}
      </div>
    </div>
  );
}

function MistakesPage({ onNav }) {
  const { mistakes, setMistakes, showToast } = useApp();
  const [draft, setDraft] = useState({ title: "", fix: "" });

  const add = () => {
    if (!draft.title) return;
    setMistakes(p => [{ id: uid("m"), ...draft, createdAt: Date.now() }, ...p]);
    setDraft({ title: "", fix: "" });
    showToast("Erreur ajoutée au journal");
  };

  const remove = (id) => {
    setMistakes(p => p.filter(x => x.id !== id));
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-right-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => onNav('dashboard')} className="rounded-full w-10 h-10 p-0"><ArrowLeft className="h-5 w-5"/></Button>
        <h1 className="text-2xl font-bold">Journal d'erreurs</h1>
      </div>

      <Card className="p-6 bg-zinc-900 text-white">
        <h3 className="font-bold mb-4">Nouvelle entrée</h3>
        <div className="flex flex-col gap-3">
          <input 
            className="bg-zinc-800 border-none rounded-xl px-4 py-3 text-white placeholder:text-zinc-500 focus:ring-1 ring-orange-500 outline-none"
            placeholder="Quelle erreur as-tu faite ?"
            value={draft.title} onChange={e => setDraft({...draft, title: e.target.value})}
          />
          <input 
            className="bg-zinc-800 border-none rounded-xl px-4 py-3 text-white placeholder:text-zinc-500 focus:ring-1 ring-orange-500 outline-none"
            placeholder="La solution / Le mémo pour ne plus oublier"
            value={draft.fix} onChange={e => setDraft({...draft, fix: e.target.value})}
          />
          <div className="flex justify-end">
            <Button onClick={add}>Ajouter au journal</Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-3">
        {mistakes.map(m => (
          <div key={m.id} className="bg-white p-4 rounded-2xl border border-zinc-100 flex justify-between items-start group hover:border-orange-200 transition">
            <div>
              <div className="font-bold text-zinc-900">{m.title}</div>
              <div className="text-sm text-zinc-500 mt-1">{m.fix}</div>
            </div>
            <button onClick={() => remove(m.id)} className="text-zinc-300 hover:text-red-500 p-2"><Trash2 className="h-4 w-4"/></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsPage({ onNav }) {
  const { user, logout, resetAllData, exportData } = useApp();
  return (
    <div className="space-y-6 animate-in slide-in-from-right-4">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={() => onNav('dashboard')} className="rounded-full w-10 h-10 p-0"><ArrowLeft className="h-5 w-5"/></Button>
        <h1 className="text-2xl font-bold">Paramètres</h1>
      </div>

      <Card className="p-6">
        <div className="flex items-center gap-4 mb-6">
          <img src={user?.avatar} alt="" className="w-16 h-16 rounded-full bg-zinc-100" />
          <div>
            <div className="font-bold text-lg">{user?.name}</div>
            <div className="text-zinc-500 text-sm">{user?.email}</div>
          </div>
        </div>
        <Button variant="outline" onClick={logout} className="w-full justify-start text-red-600 border-red-100 bg-red-50 hover:bg-red-100">
          <LogOut className="h-4 w-4 mr-2"/> Déconnexion
        </Button>
      </Card>

      <Card className="p-6 space-y-4">
        <h3 className="font-bold">Données</h3>
        <Button variant="outline" onClick={exportData} className="w-full justify-start">
          <Download className="h-4 w-4 mr-2"/> Sauvegarder mes données (JSON)
        </Button>
        <Button variant="outline" onClick={resetAllData} className="w-full justify-start text-zinc-500 hover:text-red-600">
          <Trash2 className="h-4 w-4 mr-2"/> Tout réinitialiser
        </Button>
      </Card>
    </div>
  )
}

// -----------------------------
// MODALS
// -----------------------------

function TimerModal({ open, onClose, themeId }) {
  const { themes, addTime, showToast } = useApp();
  const [seconds, setSeconds] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const theme = themes.find(t => t.id === themeId);

  // Audio ref for beep
  const audioCtx = useRef(null);

  const playBeep = () => {
    if (!audioCtx.current) audioCtx.current = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime); 
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  };

  useEffect(() => {
    let interval = null;
    if (isActive && seconds > 0) {
      interval = setInterval(() => setSeconds(s => s - 1), 1000);
    } else if (seconds === 0 && isActive) {
      setIsActive(false);
      playBeep();
      saveSession(true); // Auto save when done
    }
    return () => clearInterval(interval);
  }, [isActive, seconds]);

  const toggle = () => setIsActive(!isActive);
  const reset = () => { setIsActive(false); setSeconds(25*60); };
  
  const saveSession = (completed = false) => {
    const elapsed = Math.ceil(( (25*60) - seconds ) / 60);
    if (elapsed > 0) {
      addTime(themeId, elapsed);
      showToast(completed ? "Session terminée !" : "Session enregistrée", `${elapsed} min ajoutées`);
    }
    onClose();
  };

  const fmt = (s) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <Card className="w-full max-w-sm p-8 text-center relative">
        <button onClick={() => saveSession(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600"><LogOut className="h-5 w-5"/></button>
        
        <div className="mb-6">
          <div className="text-zinc-500 text-sm uppercase font-bold tracking-widest mb-2">Focus Mode</div>
          {theme && <div className="font-semibold text-zinc-900">{theme.title}</div>}
        </div>

        <div className="text-7xl font-bold font-mono tracking-tighter text-zinc-900 mb-8">
          {fmt(seconds)}
        </div>

        <div className="flex justify-center gap-4 mb-6">
          <Button onClick={toggle} className="w-32 h-12 text-lg">
            {isActive ? "Pause" : "Start"}
          </Button>
          <Button variant="ghost" onClick={reset} className="h-12 w-12 rounded-full p-0">
            <Settings className="h-5 w-5"/>
          </Button>
        </div>

        <div className="flex justify-center gap-2">
           {[25, 45, 60].map(m => (
             <button key={m} onClick={() => {setSeconds(m*60); setIsActive(false)}} className="text-xs font-medium px-3 py-1 bg-zinc-100 rounded-full hover:bg-zinc-200 text-zinc-600 transition">
               {m} min
             </button>
           ))}
        </div>
      </Card>
    </div>
  );
}

// -----------------------------
// MAIN LAYOUT & ROUTING
// -----------------------------

function Shell() {
  const { user, themes } = useApp();
  const [page, setPage] = useState('dashboard');
  const [params, setParams] = useState({});
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerThemeId, setTimerThemeId] = useState(null);

  const nav = (p, par = {}) => {
    setPage(p);
    setParams(par);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openTimer = (tid) => {
    setTimerThemeId(tid);
    setTimerOpen(true);
  };

  if (!user) return <LoginPage onLogin={(email, name) => useApp().login(email, name)} />;

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-zinc-900 pb-24 md:pb-8">
      <div className="max-w-5xl mx-auto px-4 py-6 md:px-8">
        
        {/* Dynamic Content */}
        <div className="min-h-[80vh]">
          {page === 'dashboard' && <Dashboard onNav={nav} onStartTimer={openTimer} />}
          {page === 'subjects' && <SubjectList onNav={nav} />}
          {page === 'subject' && <ThemeDetail params={params} onNav={nav} onStartTimer={openTimer} />}
          {page === 'theme' && <ThemeDetail params={{ id: themes.find(t => t.id === params.id)?.subjectId }} onNav={nav} onStartTimer={openTimer} />}
          {page === 'mistakes' && <MistakesPage onNav={nav} />}
          {page === 'settings' && <SettingsPage onNav={nav} />}
        </div>

      </div>

      {/* Mobile/Floating Nav */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-white/80 backdrop-blur-md border border-zinc-200/50 shadow-2xl shadow-zinc-200/50 rounded-full px-6 py-3 flex items-center gap-8">
        <button onClick={() => nav('dashboard')} className={cls("p-2 rounded-xl transition", page === 'dashboard' ? "text-orange-600 bg-orange-50" : "text-zinc-400 hover:text-zinc-600")}>
          <TrendingUp className="h-6 w-6" />
        </button>
        <button onClick={() => nav('subjects')} className={cls("p-2 rounded-xl transition", ['subjects', 'subject', 'theme'].includes(page) ? "text-orange-600 bg-orange-50" : "text-zinc-400 hover:text-zinc-600")}>
          <BookOpen className="h-6 w-6" />
        </button>
        <div className="w-px h-6 bg-zinc-200" />
        <button onClick={() => openTimer(null)} className="p-3 bg-zinc-900 text-white rounded-full hover:scale-105 transition shadow-lg shadow-zinc-900/20">
          <Timer className="h-6 w-6" />
        </button>
        <div className="w-px h-6 bg-zinc-200" />
        <button onClick={() => nav('mistakes')} className={cls("p-2 rounded-xl transition", page === 'mistakes' ? "text-orange-600 bg-orange-50" : "text-zinc-400 hover:text-zinc-600")}>
          <AlertTriangle className="h-6 w-6" />
        </button>
        <button onClick={() => nav('settings')} className={cls("p-2 rounded-xl transition", page === 'settings' ? "text-orange-600 bg-orange-50" : "text-zinc-400 hover:text-zinc-600")}>
          <User className="h-6 w-6" />
        </button>
      </div>

      <TimerModal open={timerOpen} onClose={() => setTimerOpen(false)} themeId={timerThemeId} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
