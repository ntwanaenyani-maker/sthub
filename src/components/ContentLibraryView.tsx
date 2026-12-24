import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Bookmark,
  BookmarkCheck,
  X,
  Trash2,
  CheckCircle2,
  Video,
  Lock,
  Upload,
} from 'lucide-react';
import type {
  ContentItem,
  ContentKind,
  PlatformSettings,
  RegionName,
  RoleKey,
  SubmissionRecord,
  UserRecord,
} from '../types/steamhub';
import {
  canAllocateCoursesOrModules,
  getAllAvailableCourses,
  getAllAvailableRegions,
  isAddonEnabled,
  isAdminRole,
  isCourseAssignedToTeacher,
  isLearnerLinkedToActor,
} from '../utils/rbac';
import { COURSES } from '../data/seedData';
import { formatRelativeTime } from '../utils/storage';
import { getAuthHeaders } from '../lib/authHeaders';
import { ProtectedVideoPlayer } from './ProtectedVideoPlayer';

interface ContentLibraryViewProps {
  content: ContentItem[];
  submissions: SubmissionRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  siteConfig: PlatformSettings;
  availableRegions?: string[];
  onCreateContent: (item: Omit<ContentItem, 'id' | 'views' | 'completions' | 'weeklyDelta' | 'updatedAt'>) => void;
  onToggleOffline: (contentId: string) => void;
  onToggleStatus: (contentId: string) => void;
  onDeleteContent: (contentId: string) => void;
  onViewContent: (contentId: string) => void;
  onSubmitQuiz: (contentId: string, score: number, maxScore: number) => void;
  onGradeSubmission: (submissionId: string, feedback: string) => void;
}

const VAULT_PRESET_VIDEOS = [
  { id: 'vid-robotics-sensors', label: 'Vault Sample: Ultrasonic Rover Calibration (MP4)' },
  { id: 'vid-coding-loops', label: 'Vault Sample: Loops & Sprite State Machines (MP4)' },
];

export const ContentLibraryView: React.FC<ContentLibraryViewProps> = ({
  content,
  submissions,
  activeUser,
  effectiveRole,
  siteConfig,
  availableRegions,
  onCreateContent,
  onToggleOffline,
  onToggleStatus,
  onDeleteContent,
  onViewContent,
  onSubmitQuiz,
  onGradeSubmission,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | ContentKind>('all');
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});

  const availableCourses = getAllAvailableCourses(siteConfig);
  const regionOptions =
    availableRegions && availableRegions.length > 0
      ? availableRegions
      : getAllAvailableRegions(siteConfig);

  const canAdmin = isAdminRole(effectiveRole);
  const canManageCourses = canAllocateCoursesOrModules(effectiveRole);
  const isTeacher = effectiveRole === 'teacher';
  const canAuthor =
    canAdmin || isTeacher || effectiveRole === 'regional_manager';
  const isCustomLimited = Boolean(activeUser.accessPolicy) && !canAdmin && activeUser.role === effectiveRole;

  const teacherCourses = useMemo(
    () =>
      isTeacher
        ? availableCourses.filter((c) => isCourseAssignedToTeacher('teacher', activeUser, c))
        : availableCourses,
    [isTeacher, availableCourses, activeUser]
  );

  // Create form state
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ContentKind>('lesson');
  const [courseName, setCourseName] = useState<string>(teacherCourses[0] || availableCourses[0] || COURSES[0]);
  const [region, setRegion] = useState<RegionName>('All Regions');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [videoDurationLabel, setVideoDurationLabel] = useState('06:30');
  const [presetVideoId, setPresetVideoId] = useState(VAULT_PRESET_VIDEOS[0].id);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const resolvedCourseName = teacherCourses.includes(courseName)
    ? courseName
    : teacherCourses[0] || '';

  const canViewVideos = canAdmin || activeUser.accessPolicy?.canViewVideos !== false;
  const canSaveOffline =
    isAddonEnabled(siteConfig.addons, 'addon-pwa-offline') &&
    (canAdmin || activeUser.accessPolicy?.canSaveOffline !== false);
  const vaultAddonEnabled = isAddonEnabled(siteConfig.addons, 'addon-video-vault');
  const guardAddonEnabled = isAddonEnabled(siteConfig.addons, 'addon-screen-guard');
  const watermarkEnabled =
    guardAddonEnabled && siteConfig.security.watermarkVideosAndPages;
  const viewerLabel = `${activeUser.displayName} · ${activeUser.email}`;

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return content.filter((item) => {
      if (!canAuthor && item.status !== 'published') return false;
      if (isTeacher && !isCourseAssignedToTeacher('teacher', activeUser, item.courseName)) {
        return false;
      }
      if (!isTeacher && isCustomLimited && activeUser.courseIds.length > 0 && !activeUser.courseIds.includes(item.courseName)) {
        return false;
      }
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.courseName.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });
  }, [content, kindFilter, query, canAuthor, isTeacher, isCustomLimited, activeUser]);

  const visibleSubmissions = useMemo(
    () =>
      isTeacher
        ? submissions.filter((sub) => isLearnerLinkedToActor('teacher', activeUser, sub.learnerId))
        : submissions,
    [submissions, isTeacher, activeUser]
  );

  const handleOpen = (item: ContentItem) => {
    setSelectedItem(item);
    setQuizAnswers({});
    setQuizResult(null);
    onViewContent(item.id);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if ((kind === 'course' || kind === 'video') && !canManageCourses) return;
    if (isTeacher && (!resolvedCourseName || !isCourseAssignedToTeacher('teacher', activeUser, resolvedCourseName))) {
      return;
    }
    const targetCourse = resolvedCourseName || availableCourses[0] || COURSES[0];
    setUploadError(null);

    if (kind === 'video') {
      let resolvedVideoId = presetVideoId;
      if (videoFile) {
        setUploading(true);
        try {
          const headers = await getAuthHeaders({
            'Content-Type': videoFile.type || 'video/mp4',
            'X-Video-Title': encodeURIComponent(title.trim()),
            'X-Video-Course': encodeURIComponent(courseName),
            'X-Video-Mime': videoFile.type || 'video/mp4',
          });
          const resp = await fetch('/api/videos/upload', {
            method: 'POST',
            headers,
            credentials: 'same-origin',
            body: videoFile,
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data.video?.id) {
            setUploadError(
              data.error ||
                'Sign in with Google or staff admin password to upload new video files, or select a vault sample stream.'
            );
            setUploading(false);
            return;
          }
          resolvedVideoId = String(data.video.id);
        } catch {
          setUploadError('Unable to upload video file to the protected vault right now.');
          setUploading(false);
          return;
        } finally {
          setUploading(false);
        }
      }

      onCreateContent({
        title: title.trim(),
        kind: 'video',
        courseName: targetCourse,
        region,
        authorId: activeUser.id,
        authorName: activeUser.displayName,
        summary: summary.trim() || 'Stream-only protected video course module.',
        body:
          body.trim() ||
          'Watch inside SteamHub. Downloads, context-menu saving, and offline file caching are disabled.',
        videoId: resolvedVideoId,
        videoDurationLabel: videoDurationLabel.trim() || '06:30',
        noDownload: true,
        status: 'published',
        offlineSaved: false,
      });

      setTitle('');
      setSummary('');
      setBody('');
      setVideoFile(null);
      setShowCreate(false);
      return;
    }

    onCreateContent({
      title: title.trim(),
      kind,
      courseName: targetCourse,
      region,
      authorId: activeUser.id,
      authorName: activeUser.displayName,
      summary: summary.trim() || 'SteamHub curriculum module.',
      body: body.trim() || 'Detailed module content and guided activity steps.',
      dueDate: dueDate || undefined,
      status: 'published',
      offlineSaved: false,
    });
    setTitle('');
    setSummary('');
    setBody('');
    setDueDate('');
    setShowCreate(false);
  };

  const handleGradeQuiz = () => {
    if (!selectedItem?.questions?.length) return;
    let score = 0;
    for (const q of selectedItem.questions) {
      if (quizAnswers[q.id] === q.correctIndex) score += 1;
    }
    const maxScore = selectedItem.questions.length;
    onSubmitQuiz(selectedItem.id, score, maxScore);
    setQuizResult(`Score recorded: ${score} / ${maxScore}. Leaderboard points updated.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Curriculum · {content.filter((c) => c.kind === 'video').length} protected video modules ·{' '}
            {content.filter((c) => c.offlineSaved && !c.noDownload).length} cached offline
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Content library
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage protected video courses, lesson plans, homework, and quizzes. Video streams prohibit downloads and carry viewer watermarks.
          </p>
        </div>
        {canAuthor && (!isTeacher || teacherCourses.length > 0) && (
          <button
            type="button"
            onClick={() => setShowCreate((p) => !p)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New content
          </button>
        )}
      </div>

      {isCustomLimited && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#3B5BDB] dark:text-[#7493FF]" aria-hidden="true" />
          <span>
            Profile scope active: showing assigned courses (
            {activeUser.courseIds.length > 0 ? activeUser.courseIds.join(', ') : 'All courses'})
            {!canViewVideos ? ' · Video playback disabled' : ''}
            {!canSaveOffline ? ' · Offline saving disabled' : ''}
          </span>
        </div>
      )}

      {canAuthor && showCreate && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Publish learning material or protected video course
          </h2>

          {uploadError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-800 dark:text-red-300"
            >
              {uploadError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="cnt-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Title
              </label>
              <input
                id="cnt-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Week 04: Servo Motors & Calibration"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="cnt-kind" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Type
              </label>
              <select
                id="cnt-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as ContentKind)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {canManageCourses && <option value="video">Protected video (No download)</option>}
                <option value="lesson">Lesson plan</option>
                {canManageCourses && <option value="course">Course</option>}
                <option value="homework">Homework</option>
                <option value="quiz">Quiz</option>
              </select>
            </div>
            <div>
              <label htmlFor="cnt-course" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course
              </label>
              <select
                id="cnt-course"
                value={resolvedCourseName}
                onChange={(e) => setCourseName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {teacherCourses.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {kind === 'video' ? (
              <>
                <div className="sm:col-span-2">
                  <label htmlFor="cnt-video-file" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Upload protected video file (MP4, WebM, Ogg · max 60 MB)
                  </label>
                  <label
                    htmlFor="cnt-video-file"
                    className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 shrink-0 text-[#3B5BDB]" aria-hidden="true" />
                    <span className="truncate">
                      {videoFile
                        ? `${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB)`
                        : 'Choose .mp4 / .webm / .ogg file (or use vault sample)'}
                    </span>
                    <input
                      id="cnt-video-file"
                      type="file"
                      accept="video/mp4,video/webm,video/ogg"
                      onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div>
                  <label htmlFor="cnt-video-preset" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Or vault stream source
                  </label>
                  <select
                    id="cnt-video-preset"
                    value={presetVideoId}
                    disabled={Boolean(videoFile)}
                    onChange={(e) => setPresetVideoId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
                  >
                    {VAULT_PRESET_VIDEOS.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cnt-duration" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Duration label
                  </label>
                  <input
                    id="cnt-duration"
                    value={videoDurationLabel}
                    onChange={(e) => setVideoDurationLabel(e.target.value)}
                    placeholder="08:40"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </>
            ) : (
              <div>
                <label htmlFor="cnt-due" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Due date (optional)
                </label>
                <input
                  id="cnt-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label htmlFor="cnt-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Target region
              </label>
              <select
                id="cnt-region"
                value={region}
                onChange={(e) => setRegion(e.target.value as RegionName)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="All Regions">All Regions</option>
                {regionOptions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="cnt-summary" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Summary
              </label>
              <input
                id="cnt-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Brief learning outcome for learners and parents"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label htmlFor="cnt-body" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Lesson notes / instructions
              </label>
              <textarea
                id="cnt-body"
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write step-by-step instructions or study notes…"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] text-white hover:bg-[#324FC4] disabled:opacity-50 cursor-pointer"
            >
              {uploading ? 'Uploading to vault…' : 'Publish item'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 self-start">
          {(['all', 'video', 'course', 'lesson', 'homework', 'quiz'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                kindFilter === k
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {k === 'all' ? 'All' : k === 'video' ? 'Video courses' : k.charAt(0).toUpperCase() + k.slice(1)}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses or lessons…"
            aria-label="Search content library"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Content cards */}
      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No content modules match your current filter or assigned courses.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleItems.map((item) => {
            const isVideo = item.kind === 'video';
            const streamOnly = Boolean(item.noDownload || isVideo);
            return (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      {isVideo && <Video className="w-3.5 h-3.5 text-[#3B5BDB] dark:text-[#7493FF]" aria-hidden="true" />}
                      {isVideo ? 'Video course' : item.kind.charAt(0).toUpperCase() + item.kind.slice(1)} · {item.courseName}
                    </span>
                    <span
                      className={
                        item.status === 'published'
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : 'text-amber-600 dark:text-amber-400 font-semibold'
                      }
                    >
                      {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.summary}
                  </p>
                  <div className="mt-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {item.views.toLocaleString()} views · {item.completions.toLocaleString()} completed
                    {item.videoDurationLabel ? ` · ${item.videoDurationLabel}` : ''}
                    {item.dueDate ? ` · Due ${item.dueDate}` : ''}
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleOpen(item)}
                    className="flex-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {isVideo ? 'Watch stream' : item.kind === 'quiz' ? 'Open quiz' : 'Read module'}
                  </button>

                  {streamOnly || !canSaveOffline ? (
                    <span
                      title={
                        streamOnly
                          ? 'Stream-only protected video — downloading disabled'
                          : 'Offline download disabled by profile limit'
                      }
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500"
                    >
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleOffline(item.id)}
                      aria-label={item.offlineSaved ? `Remove ${item.title} from offline cache` : `Save ${item.title} offline`}
                      title={item.offlineSaved ? 'Saved offline' : 'Save offline'}
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        item.offlineSaved
                          ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#6384FF] bg-blue-50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item.offlineSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    </button>
                  )}

                  {canAuthor && (canManageCourses || (item.kind !== 'course' && item.kind !== 'video')) && (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleStatus(item.id)}
                        className="px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {item.status === 'published' ? 'Draft' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteContent(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Submissions & Teacher Feedback panel */}
      {canAuthor && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            {isTeacher ? 'Linked learner submissions and marking' : 'Learner submissions and marking'}
          </h2>
          {visibleSubmissions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No submissions from your linked learners yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleSubmissions.map((sub) => (
                <div key={sub.id} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {sub.learnerName} · {sub.contentTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                      {sub.status === 'graded' ? `Graded ${sub.score}/${sub.maxScore}` : 'Awaiting marking'} · {formatRelativeTime(sub.submittedAt)}
                    </div>
                    {sub.feedback && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        Feedback: {sub.feedback}
                      </p>
                    )}
                  </div>
                  {sub.status !== 'graded' && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={feedbackDraft[sub.id] || ''}
                        onChange={(e) => setFeedbackDraft((p) => ({ ...p, [sub.id]: e.target.value }))}
                        placeholder="Add short feedback…"
                        aria-label={`Feedback for ${sub.learnerName}`}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 w-52"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onGradeSubmission(
                            sub.id,
                            feedbackDraft[sub.id]?.trim() || 'Reviewed and marked complete.'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#3B5BDB] text-white text-xs font-semibold hover:bg-[#324FC4] whitespace-nowrap cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Mark graded
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Content Reader / Protected Video Player / Quiz Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reader-title"
        >
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedItem.courseName} · {selectedItem.authorName} · {selectedItem.region}
                </p>
                <h2 id="reader-title" className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {selectedItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Close content reader"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedItem.kind === 'video' && selectedItem.videoId && (
              <div className="mt-4">
                <ProtectedVideoPlayer
                  videoId={selectedItem.videoId}
                  title={selectedItem.title}
                  durationLabel={selectedItem.videoDurationLabel}
                  viewerLabel={viewerLabel}
                  canViewVideos={canViewVideos}
                  watermarkEnabled={watermarkEnabled}
                  vaultEnabled={vaultAddonEnabled}
                />
              </div>
            )}

            <div className="mt-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {selectedItem.body}
            </div>

            {selectedItem.kind === 'quiz' && selectedItem.questions && (
              <div className="mt-6 space-y-4 border-t border-slate-200 dark:border-slate-800 pt-5">
                {selectedItem.questions.map((q, idx) => (
                  <div key={q.id} className="space-y-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {idx + 1}. {q.prompt}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-800 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={quizAnswers[q.id] === optIdx}
                            onChange={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                {quizResult && (
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                    {quizResult}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleGradeQuiz}
                  className="px-4 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-sm font-semibold cursor-pointer"
                >
                  Submit quiz answers
                </button>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
