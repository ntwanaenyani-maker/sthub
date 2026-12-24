import React, { useState } from 'react';
import { Sparkles, BookOpen, CheckCircle2, Wand2, FileText, Brain, Copy } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface AiLessonPlannerViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const AiLessonPlannerView: React.FC<AiLessonPlannerViewProps> = ({ activeUser, activeSchool }) => {
  const [topic, setTopic] = useState('Introduction to Renewable Solar Energy & Circuits');
  const [gradeLevel, setGradeLevel] = useState('Grade 8 (Intermediate)');
  const [duration, setDuration] = useState('60 Minutes');
  const [generating, setGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<{
    title: string;
    objectives: string[];
    sections: Array<{ heading: string; body: string }>;
    quiz: Array<{ q: string; options: string[]; answer: string }>;
  } | null>({
    title: 'Solar Energy & Simple Photovoltaic Circuits',
    objectives: [
      'Understand photovoltaic energy conversion principles',
      'Construct a series and parallel mini solar circuit',
      'Analyze real-world energy efficiency metrics',
    ],
    sections: [
      { heading: '1. Hook & Introduction (10 mins)', body: 'Engage students with a real-world inquiry: how sunlight is converted directly into electrical current using semiconductor silicon cells.' },
      { heading: '2. Guided Lab Practice (30 mins)', body: 'Students pair up with breadboards, multimeters, and mini solar panels to measure voltage output under varying incident light angles.' },
      { heading: '3. Assessment & Discussion (20 mins)', body: 'Review findings on energy loss and discuss large-scale grid applications in South Africa.' },
    ],
    quiz: [
      { q: 'What material is primarily used in photovoltaic solar cells?', options: ['Copper', 'Silicon Semiconductor', 'Rubber', 'Aluminum'], answer: 'Silicon Semiconductor' },
      { q: 'In a series circuit, what happens to total voltage when adding a second solar panel?', options: ['Voltage adds together', 'Voltage drops to zero', 'Voltage remains identical', 'Current doubles'], answer: 'Voltage adds together' },
    ],
  });
  const [copied, setCopied] = useState(false);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setCopied(false);
    setTimeout(() => {
      setGenerating(false);
      setGeneratedPlan({
        title: topic,
        objectives: [
          `Master key concepts and practical applications of ${topic}`,
          `Engage ${gradeLevel} students with hands-on inquiry & critical thinking`,
          `Evaluate mastery through formative quizzes and interactive exercises (${duration})`,
        ],
        sections: [
          { heading: `1. Core Concepts & Introduction (${Math.round(parseInt(duration) * 0.25) || 15} mins)`, body: `Introduce foundational definitions and real-world relevance of ${topic} tailored for ${gradeLevel}.` },
          { heading: `2. Guided Activity & Practice (${Math.round(parseInt(duration) * 0.5) || 30} mins)`, body: `Interactive student-led exercises, collaborative problem solving, and guided instructor oversight.` },
          { heading: `3. Formative Assessment & Closure (${Math.round(parseInt(duration) * 0.25) || 15} mins)`, body: `Review key takeaways, answer student questions, and administer automated quiz check.` },
        ],
        quiz: [
          { q: `What is the primary objective of studying ${topic}?`, options: ['Theoretical memorization', 'Practical problem solving & mastery', 'Passing exams only', 'None of the above'], answer: 'Practical problem solving & mastery' },
          { q: 'Which methodology best supports retention in this lesson?', options: ['Passive listening', 'Hands-on inquiry and discussion', 'Copying textbook chapters', 'Rote recitation'], answer: 'Hands-on inquiry and discussion' },
        ],
      });
    }, 900);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            AI Lesson Planner &amp; Quiz Generator
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Powered by Gemini AI to instantly generate curriculum-aligned lesson plans, behavioral rubrics, and automated quizzes for teachers at {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-[#3B5BDB] dark:text-[#7493FF] border border-blue-200 dark:border-blue-800">
            <Brain className="w-3.5 h-3.5" aria-hidden="true" />
            Gemini AI Engine Active
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleGenerate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Wand2 className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            AI Prompt Configuration
          </h2>

          <div>
            <label htmlFor="ai-topic" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Lesson Topic or Curriculum Subject
            </label>
            <input
              id="ai-topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Introduction to Python Functions & Loops"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-grade" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Grade / Level
              </label>
              <select
                id="ai-grade"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="Grade 7 (Senior Primary)">Grade 7 (Senior Primary)</option>
                <option value="Grade 8 (Intermediate)">Grade 8 (Intermediate)</option>
                <option value="Grade 9 (High School)">Grade 9 (High School)</option>
                <option value="Grade 10–12 (FET Phase)">Grade 10–12 (FET Phase)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ai-dur" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Duration
              </label>
              <select
                id="ai-dur"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="45 Minutes">45 Minutes</option>
                <option value="60 Minutes">60 Minutes</option>
                <option value="90 Minutes">90 Minutes (Double Period)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {generating ? 'Generating Lesson Plan with Gemini AI…' : 'Generate Lesson & Quiz'}
          </button>
        </form>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5 shadow-xs">
          {generatedPlan ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <span className="text-[11px] font-mono font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                    {gradeLevel} · {duration}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {generatedPlan.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(generatedPlan, null, 2));
                    setCopied(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copied ? 'Copied!' : 'Copy Lesson Plan'}
                </button>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Learning Objectives
                </h3>
                <ul className="space-y-1.5">
                  {generatedPlan.objectives.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Structured Lesson Sections
                </h3>
                {generatedPlan.sections.map((sec, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-3 space-y-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{sec.heading}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{sec.body}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Automated Quiz Assessment
                </h3>
                {generatedPlan.quiz.map((qz, idx) => (
                  <div key={idx} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-3.5 space-y-2">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Q{idx + 1}. {qz.q}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                      {qz.options.map((opt, oIdx) => (
                        <div
                          key={oIdx}
                          className={`rounded-md px-2.5 py-1.5 border ${
                            opt === qz.answer
                              ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-semibold'
                              : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {opt} {opt === qz.answer && '✓'}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-slate-400">
              Configure prompt parameters and click generate to create an AI lesson plan.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
