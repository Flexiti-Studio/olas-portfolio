"use client";
import { useState, useRef, useCallback, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, FileText, X, XCircle, ChevronRight, CheckCircle2, Loader2, BookOpen, Sparkles, ListFilter, ArrowLeft } from "lucide-react";
import { readPdf } from "@/lib/study/pdfText";

const FOCUS_AREAS = ["Technical Skills", "Behavioural Questions", "System Design", "Company Culture", "Role-specific Knowledge", "General Interview Tips"];
const DEPTHS = [
  { id: "quick", label: "Quick", sub: "3 modules" },
  { id: "standard", label: "Standard", sub: "5 modules" },
  { id: "comprehensive", label: "Comprehensive", sub: "8+ modules" },
];

type ModuleStatus = "pending" | "generating" | "completed" | "failed";

function CourseCreatorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");

  // Mode: "automatic" vs "manual"
  const [creationMode, setCreationMode] = useState<"automatic" | "manual">(
    modeParam === "manual" ? "manual" : "automatic"
  );

  // Automatic mode state
  const [tab, setTab] = useState<"text" | "pdf">("text");
  const [pastedText, setPastedText] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPages, setPdfPages] = useState(0);
  const [pdfText, setPdfText] = useState("");
  const [isReadingPdf, setIsReadingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseType, setCourseType] = useState<"interview" | "learning">("interview");
  const [learningLevel, setLearningLevel] = useState<"basic" | "beginners" | "advanced">("basic");
  const [applicationId, setApplicationId] = useState("");
  const [applications, setApplications] = useState<any[]>([]);
  const [focusAreas, setFocusAreas] = useState<string[]>([]);
  const [depth, setDepth] = useState("standard");
  const [isGenerating, setIsGenerating] = useState(false);
  const [syllabusStatus, setSyllabusStatus] = useState<"pending" | "generating" | "completed">("pending");
  const [syllabusStep, setSyllabusStep] = useState(1);
  const [modulesList, setModulesList] = useState<{ id: string; title: string; status: ModuleStatus }[]>([]);
  // Set once the course is saved; its modules are then written one by one
  const [savedCourseId, setSavedCourseId] = useState<string | null>(null);

  // Manual mode state
  const [manualTopics, setManualTopics] = useState("");
  const [isGeneratingToc, setIsGeneratingToc] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<{ message: string, type: "error" | "success" | "info" } | null>(null);

  const showToast = (message: string, type: "error" | "success" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    fetch("/api/applications").then(r => r.json()).then(d => setApplications(Array.isArray(d) ? d : [])).catch(() => { });
  }, []);

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.includes("pdf")) { showToast("Please choose a PDF file.", "error"); return; }
    setPdfFile(null);
    setPdfText("");
    setIsReadingPdf(true);
    try {
      const { text, pages } = await readPdf(file);
      if (!text) {
        showToast("This PDF has no readable text. It may be a scan.", "error");
        return;
      }
      setPdfText(text);
      setPdfPages(pages);
      setPdfFile(file);
    } catch (err) {
      console.error(err);
      showToast("Could not read this PDF.", "error");
    } finally {
      setIsReadingPdf(false);
    }
  }, []);

  const toggleFocus = (area: string) =>
    setFocusAreas(prev => prev.includes(area) ? prev.filter(a => a !== area) : [...prev, area]);

  /** Writes the lessons of each module in turn. Opens the course only when every module worked. */
  const generateModules = async (courseId: string, modules: { id: string; title: string }[]) => {
    const setStatus = (id: string, status: ModuleStatus) =>
      setModulesList(prev => prev.map(m => m.id === id ? { ...m, status } : m));
    let failed = 0;

    for (const mod of modules) {
      setStatus(mod.id, "generating");
      try {
        const res = await fetch("/api/interview-prep/generate-module", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId, moduleId: mod.id, courseType, learningLevel }),
        });
        if (!res.ok) throw new Error();
        setStatus(mod.id, "completed");
      } catch {
        failed++;
        setStatus(mod.id, "failed");
      }
    }

    if (failed) {
      showToast(`${failed} ${failed === 1 ? "module" : "modules"} could not be written.`, "error");
    } else {
      showToast("Course created successfully!", "success");
      router.push(`/admin/interview-prep/${courseId}`);
    }
  };

  // Automatic full generation handler
  const handleGenerate = async () => {
    const text = tab === "text" ? pastedText.trim() : pdfText;
    if (!text) { showToast("Please provide study material.", "error"); return; }

    const linkedApp = applications.find(a => a.id === applicationId);
    setIsGenerating(true);
    setSyllabusStatus("generating");
    setSyllabusStep(1);
    setModulesList([]);
    setSavedCourseId(null);

    try {
      const res = await fetch("/api/interview-prep/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text, title: courseTitle, focusAreas, depth, applicationId: applicationId || null,
          applicationRole: linkedApp?.job_title, applicationCompany: linkedApp?.company,
          courseType, learningLevel
        }),
      });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let generatedCourse: any = null;
      let generationError = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.step) {
              setSyllabusStep(data.step);
            }
            if (data.result) generatedCourse = data.result;
            if (data.error) generationError = data.error;
          } catch { }
        }
      }

      if (!generatedCourse?.modules?.length) {
        showToast(generationError || "Syllabus generation failed. Try again.", "error");
        setIsGenerating(false);
        return;
      }

      setSyllabusStatus("completed");

      const saveRes = await fetch("/api/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: generatedCourse.title || courseTitle || "Study Course",
          description: generatedCourse.description,
          sourceType: tab,
          sourceText: text,
          focusAreas,
          depth,
          estimatedDuration: generatedCourse.estimatedDuration,
          applicationId: applicationId || null,
          modules: generatedCourse.modules,
        }),
      });

      if (saveRes.ok) {
        const saved = await saveRes.json();
        const initialModules = saved.modules.map((m: any) => ({
          id: m.id,
          title: m.title,
          status: "pending" as const
        }));
        setModulesList(initialModules);

        setSavedCourseId(saved.id);
        // Study times; the course still works without them
        fetch(`/api/interview-prep/${saved.id}/topic-times`, { method: "POST" }).catch(() => { });
        await generateModules(saved.id, initialModules);
      } else {
        const err = await saveRes.json();
        showToast(`Failed to save course syllabus: ${err.error || "Unknown error"}`, "error");
        setIsGenerating(false);
      }
    } catch (err) {
      console.error(err); showToast("An error occurred during generation.", "error"); setIsGenerating(false);
    }
  };

  // Manual Table of Contents Generation
  const handleGenerateManualToc = async () => {
    if (!manualTopics.trim()) {
      showToast("Please paste your list of topics to learn.", "error");
      return;
    }

    setIsGeneratingToc(true);

    try {
      const res = await fetch("/api/interview-prep/generate-toc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicsText: manualTopics }),
      });

      const tocData = await res.json();
      if (!res.ok || !tocData?.modules?.length) {
        throw new Error(tocData.error || "Failed to generate table of contents");
      }

      // Save course shell with empty topic bodies
      const saveRes = await fetch("/api/interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: tocData.title || courseTitle || "Manual Study Course",
          description: tocData.description || "Structured curriculum generated from your custom topic list.",
          sourceType: "manual_topics",
          sourceText: manualTopics,
          focusAreas: ["Custom Topics", "Manual Sections"],
          depth: "custom",
          estimatedDuration: tocData.estimatedDuration || "Flexible",
          modules: tocData.modules.map((m: any, mIdx: number) => ({
            title: m.title || `Module ${mIdx + 1}`,
            description: m.description || "",
            order: mIdx + 1,
            lessons: (m.lessons || []).map((l: any, lIdx: number) => ({
              title: l.title || `Topic ${lIdx + 1}`,
              order: lIdx + 1,
              estimatedMinutes: l.estimatedMinutes || 5,
              content: {
                introduction: `Introduction to ${l.title}. Add content sections below manually or using AI.`,
                sections: [],
              },
            })),
          })),
        }),
      });

      if (!saveRes.ok) {
        const err = await saveRes.json();
        throw new Error(err.error || "Failed to save generated course");
      }

      const saved = await saveRes.json();
      // Study times; the course still works without them
      await fetch(`/api/interview-prep/${saved.id}/topic-times`, { method: "POST" }).catch(() => { });
      showToast("Course shell & Table of Contents created!", "success");
      router.push(`/admin/interview-prep/${saved.id}`);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || "An error occurred while creating course.", "error");
    } finally {
      setIsGeneratingToc(false);
    }
  };

  if (isGenerating) {
    const totalSteps = 1 + modulesList.length;
    const completedCount = (syllabusStatus === "completed" ? 1 : 0) + modulesList.filter(m => m.status === "completed").length;
    const failedModules = modulesList.filter(m => m.status === "failed");
    const isFinished = modulesList.length > 0 && modulesList.every(m => m.status === "completed" || m.status === "failed");
    const hasStopped = isFinished && failedModules.length > 0;
    const progressPercent = totalSteps > 1 ? Math.round((completedCount / totalSteps) * 100) : 0;

    return (
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-8">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 p-8 rounded-2xl shadow-2xl">
          <div className="flex items-center gap-4 mb-6">
            {hasStopped ? <XCircle className="text-red-400 shrink-0" size={32} /> : <Loader2 className="animate-spin text-indigo-400 shrink-0" size={32} />}
            <div>
              <h2 className="text-xl font-bold">{hasStopped ? "Some modules failed" : "Creating Your Course..."}</h2>
              <p className="text-zinc-400 text-sm">
                {hasStopped
                  ? `${failedModules.length} of ${modulesList.length} modules could not be written. The rest of the course is saved.`
                  : "Generating comprehensive lessons and materials"}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {syllabusStatus === "completed" ? <CheckCircle2 size={18} className="text-emerald-400 shrink-0" /> :
                syllabusStatus === "generating" ? <Loader2 size={18} className="animate-spin text-indigo-400 shrink-0" /> :
                  <div className="w-[18px] h-[18px] rounded-full border border-zinc-800 shrink-0" />}
              <span className="text-sm">
                {syllabusStatus === "generating" ? (syllabusStep === 1 ? "Analysing material..." : "Structuring syllabus...") : "Course Syllabus"}
              </span>
            </div>

            {modulesList.map((m, idx) => {
              const isDone = m.status === "completed";
              const isGeneratingMod = m.status === "generating";
              return (
                <div key={m.id} className="flex items-center gap-3">
                  {isDone ? <CheckCircle2 size={18} className="text-emerald-400 shrink-0" /> :
                    isGeneratingMod ? <Loader2 size={18} className="animate-spin text-indigo-400 shrink-0" /> :
                      m.status === "failed" ? <XCircle size={18} className="text-red-400 shrink-0" /> :
                      <div className="w-[18px] h-[18px] rounded-full border border-zinc-800 shrink-0" />}
                  <span className="text-sm">
                    {isGeneratingMod ? "Generating " : ""}Module {idx + 1}: {m.title}
                    {m.status === "failed" && <span className="text-red-400 font-semibold"> (failed)</span>}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-8">
            <div className="flex justify-between text-xs text-zinc-500 mb-2">
              <span>Overall Progress</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden border border-zinc-800">
              <div className="bg-indigo-500 h-2 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>

          {hasStopped && savedCourseId && (
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => generateModules(savedCourseId, failedModules)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold"
              >
                Try failed modules again
              </button>
              <button
                onClick={() => router.push(`/admin/interview-prep/${savedCourseId}`)}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-semibold"
              >
                Open course anyway
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <div className="max-w-3xl mx-auto py-12 px-6">
        <button
          onClick={() => router.push("/admin/interview-prep")}
          className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 mb-6 group transition-colors"
        >
          <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
          Back to Courses
        </button>

        <div className="text-center mb-8">
          <div className="inline-flex p-3 bg-indigo-500/20 rounded-2xl mb-4">
            <BookOpen size={28} className="text-indigo-400" />
          </div>
          <h1 className="text-3xl font-semibold mb-2">Create Study Course</h1>
          <p className="text-zinc-500 text-sm max-w-lg mx-auto">
            Choose whether to automatically generate a full course from raw documentation, or paste your topic list to build a customized curriculum table of contents.
          </p>
        </div>

        {/* Mode Selector Pill */}
        <div className="grid grid-cols-2 gap-3 p-1.5 bg-zinc-900 border border-zinc-800 rounded-2xl mb-8">
          <button
            onClick={() => setCreationMode("automatic")}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${creationMode === "automatic"
                ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/40"
              }`}
          >
            <Sparkles size={16} /> Automatic Generation
          </button>
          <button
            onClick={() => setCreationMode("manual")}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${creationMode === "manual"
                ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/30"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/40"
              }`}
          >
            <ListFilter size={16} /> Manual Topics / TOC
          </button>
        </div>

        {creationMode === "manual" ? (
          /* MANUAL TOPICS FLOW */
          <div className="space-y-6 bg-zinc-900/60 border border-zinc-800 p-6 md:p-8 rounded-2xl shadow-xl">
            <div className="border-b border-zinc-800 pb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ListFilter size={20} className="text-emerald-400" /> Paste Your Topics List
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Paste your bullet points, syllabus topics, or notes below. AI will automatically group them into modules, generate sub-headings, give the course an engaging title, and direct you straight to your interactive study dashboard.
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 block">
                Topics or Syllabus Outline
              </label>
              <textarea
                value={manualTopics}
                onChange={(e) => setManualTopics(e.target.value)}
                placeholder={`Paste your list of topics here...\n\nExample:\n- React 19 Actions and useActionState\n- Server Components vs Client Components\n- Streaming SSR with Suspense\n- Next.js App Router caching layers\n- Optimistic updates with useOptimistic\n- Server Actions security & CSRF`}
                rows={10}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 font-mono transition-colors resize-y leading-relaxed"
              />
              <div className="flex justify-between items-center text-xs text-zinc-500 mt-2">
                <span>Tip: You can paste simple bullet points, comma-separated lists, or raw notes.</span>
                <span>{manualTopics.length.toLocaleString()} chars</span>
              </div>
            </div>

            <button
              onClick={handleGenerateManualToc}
              disabled={isGeneratingToc || !manualTopics.trim()}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-emerald-600/25 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingToc ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Structuring Table of Contents...
                </>
              ) : (
                <>
                  <Sparkles size={18} /> Generate Table of Contents & Open Course <ChevronRight size={18} />
                </>
              )}
            </button>
          </div>
        ) : (
          /* AUTOMATIC GENERATION FLOW */
          <>
            {/* Input tabs */}
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-1 flex mb-6">
              {(["text", "pdf"] as const).map(t => (
                <button key={t} onClick={() => setTab(t)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${tab === t ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300"}`}>
                  {t === "text" ? "Paste Text" : "Upload PDF"}
                </button>
              ))}
            </div>

            {tab === "text" ? (
              <div className="relative mb-6">
                <textarea
                  value={pastedText}
                  onChange={e => setPastedText(e.target.value)}
                  placeholder="Paste a job description, study notes, technical docs, company research, or any material you want to learn..."
                  className="w-full min-h-[250px] bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-sm text-white placeholder-zinc-600 focus:border-indigo-500 outline-none resize-y"
                />
                <span className="absolute bottom-3 right-3 text-xs text-zinc-600">{pastedText.length.toLocaleString()} chars</span>
              </div>
            ) : (
              <div
                onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={e => { e.preventDefault(); setIsDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => fileRef.current?.click()}
                className={`mb-6 border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-colors ${isDragging ? "border-indigo-500 bg-indigo-950/20" : "border-zinc-700 hover:border-zinc-600"
                  }`}
              >
                <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
                {isReadingPdf ? (
                  <div className="flex flex-col items-center gap-3 text-sm text-zinc-300">
                    <Loader2 size={28} className="animate-spin text-indigo-400" /> Reading your PDF...
                  </div>
                ) : pdfFile ? (
                  <div>
                    <FileText size={32} className="mx-auto mb-3 text-indigo-400" />
                    <p className="font-medium text-white">{pdfFile.name}</p>
                    <p className="text-sm text-zinc-500 mt-1">{pdfPages} {pdfPages === 1 ? "page" : "pages"}, {pdfText.length.toLocaleString()} characters read</p>
                    <button onClick={e => { e.stopPropagation(); setPdfFile(null); setPdfPages(0); }}
                      className="mt-3 text-xs text-red-400 hover:text-red-300 flex items-center gap-1 mx-auto">
                      <X size={12} /> Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload size={32} className="mx-auto mb-3 text-zinc-600" />
                    <p className="text-zinc-400">Drag & drop a PDF here, or click to browse</p>
                    <p className="text-xs text-zinc-600 mt-1">PDF files only</p>
                  </>
                )}
              </div>
            )}

            {/* Options */}
            <div className="space-y-5 bg-zinc-900/60 border border-zinc-800 p-6 rounded-2xl">
              <div>
                <label className="text-sm text-zinc-400 mb-1.5 block">Course Title <span className="text-zinc-600">(optional — AI generates if blank)</span></label>
                <input value={courseTitle} onChange={e => setCourseTitle(e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer Interview Prep"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white focus:border-indigo-500 outline-none" />
              </div>

              <div>
                <label className="text-sm text-zinc-400 mb-2 block">Course Type</label>
                <div className="flex gap-2">
                  <button onClick={() => setCourseType("interview")}
                    className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${courseType === "interview" ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500"
                      }`}>Interview Prep</button>
                  <button onClick={() => setCourseType("learning")}
                    className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${courseType === "learning" ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500"
                      }`}>Learning</button>
                </div>
              </div>

              {courseType === "learning" && (
                <div>
                  <label className="text-sm text-zinc-400 mb-2 block">Learning Level</label>
                  <div className="flex gap-2">
                    {(["basic", "beginners", "advanced"] as const).map(level => (
                      <button key={level} onClick={() => setLearningLevel(level)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors capitalize ${learningLevel === level ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500"
                          }`}>{level}</button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-sm text-zinc-400 mb-1.5 block">Link to Application <span className="text-zinc-600">(optional)</span></label>
                <select value={applicationId} onChange={e => setApplicationId(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-white focus:border-indigo-500 outline-none">
                  <option value="">-- None --</option>
                  {applications.map(a => <option key={a.id} value={a.id}>{a.company} — {a.job_title}</option>)}
                </select>
              </div>

              <div>
                <label className="text-sm text-zinc-400 mb-2 block">Focus Areas</label>
                <div className="flex flex-wrap gap-2">
                  {FOCUS_AREAS.map(area => (
                    <button key={area} onClick={() => toggleFocus(area)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${focusAreas.includes(area) ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500"
                        }`}>{area}</button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-zinc-400 mb-2 block">Depth</label>
                <div className="grid grid-cols-3 gap-3">
                  {DEPTHS.map(d => (
                    <button key={d.id} onClick={() => setDepth(d.id)}
                      className={`p-3 rounded-xl border text-sm font-medium transition-colors text-left ${depth === d.id ? "bg-indigo-600 border-indigo-500 text-white" : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                        }`}>
                      <div className="font-semibold">{d.label}</div>
                      <div className={`text-xs mt-0.5 ${depth === d.id ? "text-indigo-200" : "text-zinc-600"}`}>{d.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <button onClick={handleGenerate}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-base mt-4 shadow-lg shadow-indigo-600/25">
                <BookOpen size={20} /> Generate Full Course <ChevronRight size={18} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className={`fixed bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3 z-50 border ${toast.type === "error" ? "bg-red-950/90 border-red-900/50 text-red-200" :
                toast.type === "success" ? "bg-emerald-950/90 border-emerald-900/50 text-emerald-200" :
                  "bg-zinc-900 border-zinc-800 text-white"
              }`}
          >
            {toast.type === "error" ? <X size={18} className="text-red-400" /> : <CheckCircle2 size={18} className="text-emerald-400" />}
            <span className="text-sm font-medium">{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 hover:opacity-70"><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function CourseCreator() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center">
        <Loader2 className="animate-spin text-indigo-400" size={32} />
      </div>
    }>
      <CourseCreatorContent />
    </Suspense>
  );
}
