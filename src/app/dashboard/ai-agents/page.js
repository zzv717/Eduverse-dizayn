"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "../../agents.css";
import {
  Activity, ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, CircleDot,
  Clock3, Code2, FileSearch, FlaskConical, LoaderCircle, LockKeyhole,
  Plus, RefreshCw, ShieldCheck, Sparkles, TriangleAlert, X,
} from "lucide-react";

const agents = [
  { id: "planner", label: "Planner", icon: Sparkles },
  { id: "researcher", label: "Researcher", icon: FileSearch },
  { id: "developer", label: "Developer", icon: Code2 },
  { id: "tester", label: "Tester", icon: FlaskConical },
  { id: "reviewer", label: "Reviewer", icon: CheckCircle2 },
  { id: "security", label: "Security", icon: ShieldCheck },
];
const statusLabel = {
  pending: "Navbatda", in_progress: "Bajarilmoqda", waiting_approval: "Tasdiq kerak",
  completed: "Yakunlandi", failed: "Xatolik", cancelled: "Bekor qilindi",
};

function StatusPill({ status }) {
  const Icon = status === "completed" ? Check : status === "failed" ? TriangleAlert : status === "in_progress" ? LoaderCircle : Clock3;
  return <span className={`agent-status status-${status}`}><Icon size={12} className={status === "in_progress" ? "spin" : ""}/>{statusLabel[status] || status}</span>;
}

function safeDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("uz-UZ", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function AiAgentsPage() {
  const router = useRouter();
  const abortRef = useRef(null);
  const [tasks, setTasks] = useState([]);
  const [status, setStatus] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState(null);
  const [logs, setLogs] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [context, setContext] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeRunId, setActiveRunId] = useState("");
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    try {
      const [taskResponse, statusResponse] = await Promise.all([
        fetch("/api/ai-agents/tasks", { cache: "no-store" }),
        fetch("/api/ai-agents/status", { cache: "no-store" }),
      ]);
      if (taskResponse.status === 401 || statusResponse.status === 401) {
        router.push("/login");
        return;
      }
      const taskJson = await taskResponse.json().catch(() => ({}));
      const statusJson = await statusResponse.json().catch(() => ({}));
      if (!taskResponse.ok) throw new Error(taskJson.error || "Vazifalarni olib bo’lmadi.");
      setTasks(Array.isArray(taskJson.tasks) ? taskJson.tasks : []);
      if (statusResponse.ok) setStatus(statusJson.status || null);
      setError("");
    } catch (err) {
      setError(err.message || "Server bilan bog’lanib bo’lmadi.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadDetail = useCallback(async (taskId) => {
    if (!taskId) { setDetail(null); setLogs([]); return; }
    try {
      const response = await fetch(`/api/ai-agents/tasks?taskId=${encodeURIComponent(taskId)}&includeLogs=true`, { cache: "no-store" });
      if (response.status === 401) { router.push("/login"); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Vazifa tafsilotlarini olib bo’lmadi.");
      setDetail(data.task || null);
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err) {
      setError(err.message || "Vazifa tafsilotlarini olib bo’lmadi.");
    }
  }, [router]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { refresh(); }, [refresh]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { loadDetail(selectedId); }, [selectedId, loadDetail]);
  useEffect(() => {
    if (!activeRunId) return;
    const timer = window.setInterval(() => {
      refresh();
      if (selectedId) loadDetail(selectedId);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [activeRunId, loadDetail, refresh, selectedId]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const selectedTask = detail || tasks.find((task) => task.id === selectedId) || null;
  const taskStats = status?.taskStatistics || {};
  const planTasks = Array.isArray(selectedTask?.plan?.tasks) ? selectedTask.plan.tasks : [];
  const completedIds = new Set(selectedTask?.result?.completedTaskIds || []);
  const completedCount = completedIds.size;
  const completion = planTasks.length ? Math.round(completedCount / planTasks.length * 100) : 0;
  const pendingApproval = selectedTask?.status === "waiting_approval" && selectedTask?.result?.pendingApproval === true;
  const requiresHumanReview = planTasks.some((item) => item.requiresApproval);

  async function startRun(taskId, extraContext = "") {
    setActiveRunId(taskId);
    setError("");
    setMessage("Agentlar ishga tushdi. Holat va jurnallar yangilanib turadi.");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/ai-agents/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run", taskId, context: extraContext }),
        signal: controller.signal,
      });
      if (response.status === 401) { router.push("/login"); return; }
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || data.execution?.error || "Vazifa bajarilmadi.");
      setMessage(data.execution?.status === "waiting_approval" ? "Reja inson tasdig’ini kutmoqda." : "Vazifa bajarilishi yakunlandi.");
    } catch (err) {
      if (err.name === "AbortError") setMessage("Bajarish so’rovi bekor qilindi; saqlangan holat qayta tekshirildi.");
      else setError(err.message || "Agent bajarilishida xatolik.");
    } finally {
      setActiveRunId("");
      abortRef.current = null;
      await refresh();
      await loadDetail(taskId);
    }
  }

  async function createTask(event) {
    event.preventDefault();
    if (!title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ai-agents/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", title: title.trim(), description: description.trim() }),
      });
      if (response.status === 401) { router.push("/login"); return; }
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Vazifa saqlanmadi.");
      setTitle("");
      setDescription("");
      setSelectedId(data.task.id);
      setMessage("Vazifa bazaga saqlandi. Agentlar bajarmasidan avval rejangizni ko’rishingiz mumkin.");
      await refresh();
    } catch (err) {
      setError(err.message || "Vazifa yuborilmadi.");
    } finally { setSubmitting(false); }
  }

  async function cancelTask(task) {
    if (task.status === "in_progress" && activeRunId === task.id) {
      abortRef.current?.abort();
      return;
    }
    try {
      const response = await fetch("/api/ai-agents/tasks", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", taskId: task.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Bekor qilib bo’lmadi.");
      setMessage("Vazifa bekor qilindi.");
      await refresh(); await loadDetail(task.id);
    } catch (err) { setError(err.message); }
  }

  async function resolveApproval(decision) {
    if (!selectedTask || decisionBusy) return;
    setDecisionBusy(true); setError("");
    const controller = new AbortController(); abortRef.current = controller; setActiveRunId(selectedTask.id);
    try {
      const response = await fetch("/api/ai-agents/approvals", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: selectedTask.id, decision, context }),
        signal: controller.signal,
      });
      if (response.status === 401) { router.push("/login"); return; }
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Qarorni saqlab bo’lmadi.");
      setMessage(decision === "approve" ? "Tasdiq qabul qilindi. Bajarish davom etadi." : "Taklif rad etildi.");
      await refresh(); await loadDetail(selectedTask.id);
    } catch (err) { if (err.name !== "AbortError") setError(err.message); }
    finally { setDecisionBusy(false); setActiveRunId(""); abortRef.current = null; await refresh(); await loadDetail(selectedTask.id); }
  }

  return (
    <main className="agents-page">
      <header className="agents-topbar">
        <div className="agents-brand"><span className="agents-logo"><Bot size={20}/></span><span>EDUVERSE <i>AGENT SYSTEM</i></span></div>
        <div className="agents-top-actions"><span className="agents-live"><i/> {status?.status === "ready" ? "Tizim tayyor" : "Holat tekshirilmoqda"}</span><button className="agents-icon-button" onClick={refresh} aria-label="Yangilash"><RefreshCw size={16}/></button><Link href="/dashboard" className="agents-back"><ArrowLeft size={15}/> Dashboard</Link></div>
      </header>
      <div className="agents-container">
        <div className="agents-heading"><div><div className="agents-eyebrow"><Sparkles size={13}/> MULTI-AGENT ORCHESTRATION</div><h1>AI agentlar <span>markazi</span></h1><p>Reja tuzing, tasdiqni o’zingiz boshqaring va har bir qadamning jurnalini ko’ring.</p></div><div className="agents-protocol"><LockKeyhole size={15}/><span>Fayl yozish faqat aniq tasdiq bilan</span></div></div>
        {error && <div className="agents-alert error-alert" role="alert"><TriangleAlert size={16}/><span>{error}</span><button onClick={()=>setError("")} aria-label="Yopish"><X size={15}/></button></div>}
        {message && <div className="agents-alert success-alert" role="status"><CheckCircle2 size={16}/><span>{message}</span><button onClick={()=>setMessage("")} aria-label="Yopish"><X size={15}/></button></div>}

        <section className="agents-stats" aria-label="Agent vazifalari statistikasi">
          {[ ["Jami vazifa",taskStats.total ?? "—",Activity], ["Navbatda",taskStats.pending ?? "—",Clock3], ["Bajarilmoqda",taskStats.inProgress ?? "—",LoaderCircle], ["Inson tasdig’i",taskStats.waitingApproval ?? "—",LockKeyhole], ["Yakunlangan",taskStats.completed ?? "—",CheckCircle2] ].map(([label,value,Icon])=><article className="agents-stat" key={label}><span className="agents-stat-icon"><Icon size={16}/></span><div><small>{label}</small><strong>{value}</strong></div></article>)}
        </section>

        <div className="agents-layout">
          <div className="agents-left-column">
            <section className="agents-panel create-panel"><div className="agents-panel-heading"><div><span className="agents-overline">YANGI ISH</span><h2>Vazifani rejalashtiring</h2><p>Avval vazifa saqlanadi; keyin agent bajarishini boshlaysiz.</p></div><span className="panel-index">01</span></div>
              <form onSubmit={createTask} className="agents-form"><label>Vazifa nomi<input value={title} onChange={(e)=>setTitle(e.target.value)} maxLength={200} placeholder="Masalan: kurslar sahifasi uchun testlar yozish" required/></label><label>Vazifa tafsiloti<textarea value={description} onChange={(e)=>setDescription(e.target.value)} maxLength={5000} rows={4} placeholder="Kutilayotgan natija va talablarni yozing…" required/></label><div className="agents-agent-flow">{agents.map((agent,index)=>{const Icon=agent.icon;return <div className="flow-step" key={agent.id}><span className="flow-icon"><Icon size={15}/></span><small>{agent.label}</small>{index<agents.length-1&&<i/>}</div>})}</div><button className="agents-primary-button" disabled={submitting||!title.trim()||!description.trim()}><Plus size={16}/>{submitting?"Saqlanmoqda…":"Vazifani saqlash"}<ArrowRight size={15}/></button><p className="agents-form-note"><LockKeyhole size={12}/> Developer agent hech bir faylni foydalanuvchi tasdig’isiz o’zgartira olmaydi.</p></form>
            </section>

            <section className="agents-panel task-panel"><div className="agents-panel-heading"><div><span className="agents-overline">PERSISTENT HISTORY</span><h2>Vazifalar tarixi</h2><p>Oxirgi 50 ta vazifa · faqat sizga tegishli</p></div><span className="panel-index">02</span></div>
              {loading?<div className="agents-empty"><LoaderCircle className="spin" size={20}/> Ma’lumot yuklanmoqda…</div>:tasks.length===0?<div className="agents-empty"><Bot size={23}/><strong>Hali vazifa yo’q</strong><span>Birinchi rejangizni yuqorida yarating.</span></div>:<div className="task-list">{tasks.map((task)=><button key={task.id} className={`task-list-item ${selectedId===task.id?"task-selected":""}`} onClick={()=>setSelectedId(task.id)}><span className="task-list-symbol"><Bot size={16}/></span><span className="task-list-copy"><strong>{task.title}</strong><small>{safeDate(task.createdAt)}</small></span><StatusPill status={task.status}/><ArrowRight className="task-list-arrow" size={14}/></button>)}</div>}
            </section>
          </div>

          <section className="agents-panel detail-panel"><div className="agents-panel-heading"><div><span className="agents-overline">TASK INSPECTOR</span><h2>{selectedTask?.title || "Vazifa tafsiloti"}</h2><p>{selectedTask?`Yaratildi: ${safeDate(selectedTask.createdAt)}`:"Tarixdan vazifani tanlang."}</p></div><span className="panel-index">03</span></div>
            {!selectedTask?<div className="agents-empty detail-empty"><CircleDot size={25}/><strong>Tafsilotlar shu yerda</strong><span>Vazifa rejasini, holatini va bajarilish jurnalini ko’rish uchun chapdan tanlang.</span></div>:<>
              <div className="detail-status-line"><StatusPill status={selectedTask.status}/><span className="attempt-label">Urinish #{selectedTask.executionAttempt||0}</span>{selectedTask.status==="pending"&&<button className="agents-small-button" onClick={()=>startRun(selectedTask.id,context)} disabled={Boolean(activeRunId)}><Sparkles size={13}/> Bajarishni boshlash</button>}{(selectedTask.status==="pending"||selectedTask.status==="waiting_approval"||(selectedTask.status==="in_progress"&&activeRunId===selectedTask.id))&&<button className="agents-cancel-button" onClick={()=>cancelTask(selectedTask)}>{selectedTask.status==="in_progress"?"So’rovni bekor qilish":"Bekor qilish"}</button>}</div>
              {selectedTask.status==="in_progress"&&<div className="run-progress"><div><span>Orchestrator bajarilmoqda</span><LoaderCircle size={14} className="spin"/></div><div className="run-progress-bar"><i/></div></div>}
              {planTasks.length>0&&<div className="plan-section"><div className="plan-section-head"><div><span className="agents-overline">PLANNER ROADMAP</span><h3>{planTasks.length} bosqichli reja</h3></div><strong>{completion}%</strong></div><div className="detail-progress"><i style={{width:`${completion}%`}}/></div><div className="plan-task-list">{planTasks.map((item,index)=>{const agent=agents.find((a)=>a.id===item.agent);const Icon=agent?.icon||Bot;const done=completedIds.has(item.id);const waiting=selectedTask.result?.pendingTask?.id===item.id;return <article className={`plan-task ${done?"plan-done":""} ${waiting?"plan-waiting":""}`} key={item.id}><span className="plan-step-icon">{done?<Check size={15}/>:<Icon size={15}/>}</span><div><div className="plan-task-title"><strong>{index+1}. {item.title}</strong>{item.requiresApproval&&<span className="approval-tag"><LockKeyhole size={10}/> Tasdiq talab etiladi</span>}</div><p>{item.description}</p><small>{agent?.label||item.agent}{item.dependsOn?.length?` · Bog’liqlik: ${item.dependsOn.join(", ")}`:""}</small></div>{done&&<CheckCircle2 className="plan-done-check" size={16}/>}</article>})}</div></div>}
              {pendingApproval&&<div className="approval-box"><div className="approval-title"><LockKeyhole size={16}/><div><strong>Inson tasdig’i kerak</strong><span>Taklifni tekshiring. Tasdiqlashdan oldin maqsad va o’zgarishlarni ko’rib chiqing.</span></div></div>{selectedTask.result?.pendingTask&&<div className="approval-target"><b>{selectedTask.result.pendingTask.title}</b><p>{selectedTask.result.pendingTask.description}</p><small>Agent: {selectedTask.result.pendingTask.agent}</small></div>}{requiresHumanReview&&<label className="approval-context-label">Qo’shimcha yo’riqnoma (ixtiyoriy)<textarea value={context} onChange={(e)=>setContext(e.target.value)} maxLength={5000} rows={2} placeholder="Kontekstni aniqlashtiring…"/></label>}<div className="approval-actions"><button className="approval-reject" disabled={decisionBusy} onClick={()=>resolveApproval("reject")}><X size={14}/> Rad etish</button><button className="approval-accept" disabled={decisionBusy} onClick={()=>resolveApproval("approve")}><Check size={14}/>{decisionBusy?"Bajarilmoqda…":"Tasdiqlash va davom etish"}</button></div></div>}
              {selectedTask.lastError&&<div className="task-error"><TriangleAlert size={14}/><div><strong>Bajarishda xatolik</strong><p>{selectedTask.lastError}</p></div></div>}
              {selectedTask.result?.summary&&<div className="result-box"><span className="agents-overline">NATIJA</span><p>{String(selectedTask.result.summary)}</p></div>}
              <div className="execution-logs"><div className="logs-head"><div><span className="agents-overline">AUDIT TRAIL</span><h3>Bajarilish jurnali</h3></div><button className="agents-icon-button" onClick={()=>loadDetail(selectedTask.id)} aria-label="Jurnalni yangilash"><RefreshCw size={14}/></button></div>{logs.length?logs.slice().reverse().map((log)=><div className={`log-item log-${log.level}`} key={log.id}><span className="log-dot"/><div><strong>{log.agent} <small>{log.event}</small></strong><p>{log.message}</p><time>{safeDate(log.createdAt)}</time></div></div>):<p className="logs-empty">Hozircha jurnal yozuvlari yo’q.</p>}</div>
              <p className="safety-footnote"><ShieldCheck size={13}/> Fayllar o’zgartirilmaydi, xavfsizlik tekshiruvi va aynan shu fayl uchun tasdiq talab etiladi.</p>
            </>}
          </section>
        </div>
        <footer className="agents-footer"><span>EDUVERSE AGENT ORCHESTRATOR</span><span><i/> Ma’lumotlar foydalanuvchi sessiyasi bilan himoyalangan</span></footer>
      </div>
    </main>
  );
}
