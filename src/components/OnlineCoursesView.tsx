import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CreditCard,
  FileText,
  HelpCircle,
  PlayCircle,
  Plus,
  TrendingUp,
} from 'lucide-react';
import type {
  AppCategory,
  CourseLessonSource,
  OnlineCourse,
  OnlineCourseLesson,
  PlatformSettings,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import {
  canAllocateCoursesOrModules,
  formatZar,
  isAddonEnabled,
  isCourseAssignedToTeacher,
  isLearnerLinkedToActor,
  resolveUserBranchId,
} from '../utils/rbac';
import { ProtectedVideoPlayer } from './ProtectedVideoPlayer';

interface OnlineCoursesViewProps {
  courses: OnlineCourse[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  siteConfig: PlatformSettings;
  onEnrollCourse: (courseId: string, paidAmountZar: number) => void;
  onToggleLessonComplete: (courseId: string, lessonId: string) => void;
  onCreateCourse: (course: Omit<OnlineCourse, 'id' | 'enrollments' | 'updatedAt'>) => void;
  onToggleCoursePublished: (courseId: string) => void;
}

function toSafeEmbedUrl(source: CourseLessonSource, rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (source === 'youtube') {
      const host = parsed.hostname.replace(/^www\./, '');
      if (host === 'youtu.be') {
        const vid = parsed.pathname.replace(/^\//, '').split('/')[0];
        return vid ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}` : null;
      }
      if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        if (parsed.pathname.startsWith('/embed/')) {
          const vid = parsed.pathname.split('/')[2];
          return vid ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}` : null;
        }
        const vid = parsed.searchParams.get('v');
        return vid ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}` : null;
      }
      return null;
    }
    if (source === 'vimeo') {
      const host = parsed.hostname.replace(/^www\./, '');
      if (host === 'player.vimeo.com' && parsed.pathname.startsWith('/video/')) {
        return rawUrl.trim();
      }
      if (host === 'vimeo.com') {
        const vid = parsed.pathname.replace(/^\//, '').split('/')[0];
        return /^\d+$/.test(vid) ? `https://player.vimeo.com/video/${vid}` : null;
      }
      return null;
    }
    return rawUrl.trim();
  } catch {
    return null;
  }
}

export const OnlineCoursesView: React.FC<OnlineCoursesViewProps> = ({
  courses,
  activeUser,
  effectiveRole,
  scopedBranchId,
  siteConfig,
  onEnrollCourse,
  onToggleLessonComplete,
  onCreateCourse,
  onToggleCoursePublished,
}) => {
  const canManageCourses = canAllocateCoursesOrModules(effectiveRole);
  const isTeacher = effectiveRole === 'teacher';
  const [tab, setTab] = useState<'catalog' | 'builder' | 'reports'>('catalog');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || '');
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);
  const [checkoutCourseId, setCheckoutCourseId] = useState<string | null>(null);

  // Course Builder Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AppCategory>('Coding');
  const [pricingType, setPricingType] = useState<'free' | 'paid'>('free');
  const [priceZar, setPriceZar] = useState('250');
  const [description, setDescription] = useState('');
  const [sectionTitle, setSectionTitle] = useState('Module 1 · Getting Started');
  const [lessonTitle, setLessonTitle] = useState('Lesson 1 · Core Walkthrough');
  const [lessonSource, setLessonSource] = useState<CourseLessonSource>('youtube');
  const [lessonUrl, setLessonUrl] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [lessonSummary, setLessonSummary] = useState('Structured hands-on video lesson and practice notes.');

  const visibleCourses = useMemo(
    () =>
      courses.filter((c) => {
        if (!canManageCourses && !c.published) return false;
        if (scopedBranchId !== 'all' && c.branchId !== 'all' && c.branchId !== scopedBranchId) {
          return false;
        }
        if (isTeacher && !isCourseAssignedToTeacher('teacher', activeUser, c.title, c.category, c.instructorName)) {
          return false;
        }
        return true;
      }),
    [courses, canManageCourses, isTeacher, activeUser, scopedBranchId]
  );

  const activeCourse =
    visibleCourses.find((c) => c.id === selectedCourseId) || visibleCourses[0] || null;

  const allLessons: OnlineCourseLesson[] = useMemo(
    () => (activeCourse ? activeCourse.sections.flatMap((s) => s.lessons) : []),
    [activeCourse]
  );

  const currentLesson =
    allLessons.find((l) => l.id === activeLessonId) || allLessons[0] || null;

  const enrollment = activeCourse?.enrollments.find((e) => e.userId === activeUser.id);
  const isEnrolled = Boolean(enrollment) || canManageCourses || isTeacher;
  const completedIds = enrollment?.completedLessonIds || [];
  const progressPct =
    allLessons.length > 0 ? Math.round((completedIds.length / allLessons.length) * 100) : 0;

  const reportEnrollmentsForCourse = (course: OnlineCourse) =>
    isTeacher
      ? course.enrollments.filter((e) => isLearnerLinkedToActor('teacher', activeUser, e.userId))
      : course.enrollments;

  const totalRevenue = useMemo(
    () =>
      canManageCourses
        ? visibleCourses.reduce(
            (sum, c) => sum + c.enrollments.reduce((es, e) => es + e.paidAmountZar, 0),
            0
          )
        : 0,
    [visibleCourses, canManageCourses]
  );

  const totalEnrollments = useMemo(
    () =>
      visibleCourses.reduce(
        (sum, c) =>
          sum +
          (isTeacher
            ? c.enrollments.filter((e) => isLearnerLinkedToActor('teacher', activeUser, e.userId)).length
            : c.enrollments.length),
        0
      ),
    [visibleCourses, isTeacher, activeUser]
  );

  const handleBuilderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageCourses) return;
    if (!title.trim() || !lessonTitle.trim()) return;
    const lessonId = `les-${Date.now().toString(36)}`;
    onCreateCourse({
      title: title.trim(),
      category,
      branchId: scopedBranchId === 'all' ? 'all' : resolveUserBranchId(activeUser),
      instructorName: activeUser.displayName,
      description: description.trim() || 'Structured digital STEAM course.',
      pricingType,
      priceZar: pricingType === 'paid' ? Math.max(50, Number(priceZar) || 250) : 0,
      published: true,
      sections: [
        {
          id: `sec-${Date.now().toString(36)}`,
          title: sectionTitle.trim() || 'Module 1',
          lessons: [
            {
              id: lessonId,
              title: lessonTitle.trim(),
              source: lessonSource,
              durationMinutes: 15,
              vaultVideoId: lessonSource === 'html5_vault' ? 'vid-robotics-101' : undefined,
              resourceUrl:
                lessonSource === 'youtube' || lessonSource === 'vimeo' || lessonSource === 'pdf'
                  ? lessonUrl.trim()
                  : undefined,
              summary: lessonSummary.trim(),
            },
          ],
        },
      ],
    });
    setTitle('');
    setDescription('');
    setTab('catalog');
  };

  const renderLessonMedia = (lesson: OnlineCourseLesson) => {
    if (lesson.source === 'html5_vault') {
      return (
        <ProtectedVideoPlayer
          videoId={lesson.vaultVideoId || 'vid-robotics-101'}
          title={lesson.title}
          viewerLabel={`${activeUser.displayName} · ${activeUser.email}`}
          canViewVideos={activeUser.accessPolicy?.canViewVideos !== false}
          watermarkEnabled={siteConfig.security.watermarkVideosAndPages}
          vaultEnabled={isAddonEnabled(siteConfig.addons, 'addon-video-vault')}
        />
      );
    }

    if (lesson.source === 'youtube' || lesson.source === 'vimeo') {
      const embedUrl = toSafeEmbedUrl(lesson.source, lesson.resourceUrl);
      if (!embedUrl) {
        return (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-300">
            Video URL could not be verified as a safe HTTPS YouTube or Vimeo stream.
          </div>
        );
      }
      return (
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-black">
          <iframe
            src={embedUrl}
            title={lesson.title}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }

    if (lesson.source === 'quiz' && lesson.quizQuestion) {
      const q = lesson.quizQuestion;
      return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
            <HelpCircle className="w-4 h-4" aria-hidden="true" />
            Course checkpoint quiz
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{q.prompt}</p>
          <div className="space-y-2">
            {q.options.map((opt, idx) => (
              <label
                key={idx}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <input
                  type="radio"
                  name="course-quiz"
                  checked={quizAnswer === idx}
                  onChange={() => {
                    setQuizAnswer(idx);
                    setQuizFeedback(null);
                  }}
                  className="accent-[#3B5BDB]"
                />
                {opt}
              </label>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={quizAnswer === null}
              onClick={() => {
                if (quizAnswer === q.correctIndex) {
                  setQuizFeedback('Correct answer! Lesson marked complete.');
                  if (activeCourse && !completedIds.includes(lesson.id)) {
                    onToggleLessonComplete(activeCourse.id, lesson.id);
                  }
                } else {
                  setQuizFeedback('Not quite — review the lesson notes and try again.');
                }
              }}
              className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Submit quiz answer
            </button>
            {quizFeedback && (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {quizFeedback}
              </span>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <FileText className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
          PDF / Study Workbook Reader
        </div>
        <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{lesson.summary}</p>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Smart School Online Course · {visibleCourses.length} course{visibleCourses.length === 1 ? '' : 's'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Online courses
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Structured digital sections with YouTube, Vimeo, protected HTML5 video, PDF guides, quizzes, paid/free enrollment, and progress tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'catalog'
                ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Course Player & Catalog
          </button>
          {canManageCourses && (
            <button
              type="button"
              onClick={() => setTab('builder')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'builder'
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Course Builder
            </button>
          )}
          {(canManageCourses || isTeacher) && (
            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'reports'
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {canManageCourses ? 'Sales & Progress Reports' : 'Linked Student Progress'}
            </button>
          )}
        </div>
      </div>

      {tab === 'catalog' && (
        <div className="grid lg:grid-cols-12 gap-5">
          {/* Course List */}
          <div className="lg:col-span-4 space-y-3">
            {visibleCourses.map((course) => {
              const selected = activeCourse?.id === course.id;
              const enr = course.enrollments.find((e) => e.userId === activeUser.id);
              const totalLes = course.sections.reduce((s, sec) => s + sec.lessons.length, 0);
              const pct =
                enr && totalLes > 0
                  ? Math.round((enr.completedLessonIds.length / totalLes) * 100)
                  : 0;
              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setActiveLessonId(course.sections[0]?.lessons[0]?.id || '');
                    setQuizAnswer(null);
                    setQuizFeedback(null);
                  }}
                  className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#3B5BDB] bg-white dark:bg-[#131C31]'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">{course.category}</span>
                    <span className="font-mono font-semibold tabular-nums text-[#3B5BDB] dark:text-[#7493FF]">
                      {course.pricingType === 'free' ? 'Free' : formatZar(course.priceZar)}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                    {course.title}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {course.instructorName} · {totalLes} lessons
                  </div>
                  {enr && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                        {pct}%
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Course Viewer */}
          <div className="lg:col-span-8">
            {!activeCourse ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500">
                No published courses match your current branch filter.
              </div>
            ) : (
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {activeCourse.category} · Instructor: {activeCourse.instructorName}
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {activeCourse.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {activeCourse.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canManageCourses && (
                      <button
                        type="button"
                        onClick={() => onToggleCoursePublished(activeCourse.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {activeCourse.published ? 'Published' : 'Draft'}
                      </button>
                    )}
                    {!enrollment && !isTeacher && (
                      activeCourse.pricingType === 'free' ? (
                        <button
                          type="button"
                          onClick={() => onEnrollCourse(activeCourse.id, 0)}
                          className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                        >
                          Enroll free
                        </button>
                      ) : checkoutCourseId === activeCourse.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            onEnrollCourse(activeCourse.id, activeCourse.priceZar);
                            setCheckoutCourseId(null);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          Confirm checkout ({formatZar(activeCourse.priceZar)})
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setCheckoutCourseId(activeCourse.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                          Buy course · {formatZar(activeCourse.priceZar)}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Progress strip */}
                {enrollment && (
                  <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Completion progress
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-[#3B5BDB]" style={{ width: `${progressPct}%` }} />
                    </div>
                    <span className="font-mono text-xs tabular-nums font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                      {progressPct}% ({completedIds.length}/{allLessons.length})
                    </span>
                  </div>
                )}

                {!isEnrolled ? (
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-900/50 p-6 text-center space-y-2">
                    <BookOpen className="w-6 h-6 text-[#3B5BDB] mx-auto" aria-hidden="true" />
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Enroll in {activeCourse.title} to unlock all {allLessons.length} lessons
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Includes interactive videos, downloadable study PDFs, and completion tracking.
                    </p>
                  </div>
                ) : (
                  <>
                    {currentLesson && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <PlayCircle className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                            {currentLesson.title}
                          </h3>
                          {enrollment && (
                            <button
                              type="button"
                              onClick={() => onToggleLessonComplete(activeCourse.id, currentLesson.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                completedIds.includes(currentLesson.id)
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              {completedIds.includes(currentLesson.id) ? 'Completed' : 'Mark complete'}
                            </button>
                          )}
                        </div>
                        {renderLessonMedia(currentLesson)}
                      </div>
                    )}

                    {/* Sections & Curriculum */}
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-4">
                      {activeCourse.sections.map((sec) => (
                        <div key={sec.id}>
                          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                            {sec.title}
                          </div>
                          <div className="divide-y divide-slate-100 dark:divide-slate-800">
                            {sec.lessons.map((les) => {
                              const active = currentLesson?.id === les.id;
                              const done = completedIds.includes(les.id);
                              return (
                                <button
                                  key={les.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveLessonId(les.id);
                                    setQuizAnswer(null);
                                    setQuizFeedback(null);
                                  }}
                                  className={`w-full py-2.5 px-2 flex items-center justify-between text-left rounded-md transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-blue-50/70 dark:bg-blue-950/30 text-[#3B5BDB] dark:text-[#7493FF]'
                                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 text-xs font-medium">
                                    <CheckCircle2
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <span>{les.title}</span>
                                  </div>
                                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                                    {les.source} · {les.durationMinutes}m
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {tab === 'builder' && canManageCourses && (
        <form
          onSubmit={handleBuilderSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-4 max-w-3xl"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Create structured digital course
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="cb-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course title
              </label>
              <input
                id="cb-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Micro:bit Rover Telemetry & Sensors"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cb-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="cb-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as AppCategory)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {(['Coding', 'Robotics', 'Design', 'Science', 'Maths', 'Skills'] as const).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="cb-pricing" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pricing
                </label>
                <select
                  id="cb-pricing"
                  value={pricingType}
                  onChange={(e) => setPricingType(e.target.value as 'free' | 'paid')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="free">Free</option>
                  <option value="paid">Paid (ZAR)</option>
                </select>
              </div>
              <div>
                <label htmlFor="cb-price" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Price (ZAR)
                </label>
                <input
                  id="cb-price"
                  type="number"
                  min={0}
                  disabled={pricingType === 'free'}
                  value={pricingType === 'free' ? '0' : priceZar}
                  onChange={(e) => setPriceZar(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="cb-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course summary
              </label>
              <textarea
                id="cb-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Learning objectives and tools required…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cb-sec" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First section title
              </label>
              <input
                id="cb-sec"
                value={sectionTitle}
                onChange={(e) => setSectionTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cb-les-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                First lesson title
              </label>
              <input
                id="cb-les-title"
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cb-src" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Lesson format
              </label>
              <select
                id="cb-src"
                value={lessonSource}
                onChange={(e) => setLessonSource(e.target.value as CourseLessonSource)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="youtube">YouTube Lesson (HTTPS)</option>
                <option value="vimeo">Vimeo Lesson (HTTPS)</option>
                <option value="html5_vault">HTML5 Protected Media Vault</option>
                <option value="pdf">PDF Workbook Guide</option>
              </select>
            </div>
            <div>
              <label htmlFor="cb-url" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Video / PDF HTTPS URL
              </label>
              <input
                id="cb-url"
                disabled={lessonSource === 'html5_vault'}
                value={lessonUrl}
                onChange={(e) => setLessonUrl(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Publish online course
          </button>
        </form>
      )}

      {tab === 'reports' && (canManageCourses || isTeacher) && (
        <div className="space-y-5">
          <div className={`grid gap-4 ${canManageCourses ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
            {canManageCourses && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Course sales revenue</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatZar(totalRevenue)}
                </div>
              </div>
            )}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isTeacher ? 'Linked student enrollments' : 'Student enrollments'}
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {totalEnrollments}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {isTeacher ? 'Assigned courses' : 'Catalog size'}
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {visibleCourses.length}
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isTeacher ? 'Linked student completion report' : 'Course sales & student completion report'}
              </h2>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4">Student</th>
                  {canManageCourses && <th className="py-3 px-4 text-right">Paid</th>}
                  <th className="py-3 px-4 text-right">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {visibleCourses.flatMap((c) => {
                  const totalLes = c.sections.reduce((s, sec) => s + sec.lessons.length, 0);
                  return reportEnrollmentsForCourse(c).map((enr) => {
                    const pct =
                      totalLes > 0
                        ? Math.round((enr.completedLessonIds.length / totalLes) * 100)
                        : 0;
                    return (
                      <tr key={`${c.id}-${enr.userId}`}>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {c.title}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                          {enr.userName}
                        </td>
                        {canManageCourses && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-emerald-600 dark:text-emerald-400">
                            {enr.paidAmountZar > 0 ? formatZar(enr.paidAmountZar) : 'Free'}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {pct}% ({enr.completedLessonIds.length}/{totalLes})
                        </td>
                      </tr>
                    );
                  });
                })}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
};
