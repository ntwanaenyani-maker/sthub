import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  BookAccessRecord,
  DigitalBookItem,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import { formatZar, isAdminRole } from '../utils/rbac';
import {
  DEFAULT_DIGITAL_BOOKS,
  canUserReadBook,
  computeBookProgressPct,
  resolveDropdownOptions,
} from '../utils/schoolFeatures';

const OFFLINE_BOOKS_KEY = 'steamhub_offline_books_v1';

interface DigitalLibraryViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
  effectiveRole?: RoleKey;
  books?: DigitalBookItem[];
  accessRecords?: BookAccessRecord[];
  onChangeBooks?: (next: DigitalBookItem[]) => void;
  onChangeAccessRecords?: (next: BookAccessRecord[]) => void;
  categoryOverride?: {
    renamedItems?: Record<string, string>;
    customItems?: string[];
    hiddenItems?: string[];
  };
}

function loadOfflineBookCache(): Record<string, DigitalBookItem> {
  try {
    const raw = localStorage.getItem(OFFLINE_BOOKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveOfflineBookCache(map: Record<string, DigitalBookItem>): void {
  try {
    localStorage.setItem(OFFLINE_BOOKS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export const DigitalLibraryView: React.FC<DigitalLibraryViewProps> = ({
  activeUser,
  activeSchool,
  effectiveRole,
  books,
  accessRecords,
  onChangeBooks,
  onChangeAccessRecords,
  categoryOverride,
}) => {
  const userId = activeUser?.id || 'guest';
  const actorRole = effectiveRole || activeUser?.role || 'learner';
  const canManageCatalog = isAdminRole(actorRole);

  const [localBooks, setLocalBooks] = useState<DigitalBookItem[]>(
    books && books.length > 0 ? books : DEFAULT_DIGITAL_BOOKS
  );
  const [localAccess, setLocalAccess] = useState<BookAccessRecord[]>(accessRecords || []);
  const [offlineCache, setOfflineCache] = useState<Record<string, DigitalBookItem>>(() =>
    loadOfflineBookCache()
  );

  const allBooks = books && books.length > 0 ? books : localBooks;
  const allAccess = accessRecords ?? localAccess;

  const commitBooks = (next: DigitalBookItem[]) => {
    setLocalBooks(next);
    if (onChangeBooks) onChangeBooks(next);
  };

  const commitAccess = (next: BookAccessRecord[]) => {
    setLocalAccess(next);
    if (onChangeAccessRecords) onChangeAccessRecords(next);
  };

  const [shelfTab, setShelfTab] = useState<'catalog' | 'shelf' | 'offline'>('catalog');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [notice, setNotice] = useState<string | null>(null);
  const [isOfflineNow, setIsOfflineNow] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Add Book Form
  const [showAddBook, setShowAddBook] = useState(false);
  const [nbTitle, setNbTitle] = useState('');
  const [nbAuthor, setNbAuthor] = useState('');
  const [nbCategory, setNbCategory] = useState('Science');
  const [nbPrice, setNbPrice] = useState('99');
  const [nbDesc, setNbDesc] = useState('');
  const [nbChapterTitle, setNbChapterTitle] = useState('Chapter 1: Introduction');
  const [nbChapterBody, setNbChapterBody] = useState('');

  // Protected Book Reader state
  const [readerBookId, setReaderBookId] = useState<string | null>(null);
  const [readerChapterIdx, setReaderChapterIdx] = useState(0);
  const [readerPageIdx, setReaderPageIdx] = useState(0);
  const [readerFontSize, setReaderFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [readerTheme, setReaderTheme] = useState<'paper' | 'sepia' | 'night'>('paper');
  const [showToc, setShowToc] = useState(true);

  useEffect(() => {
    const onOnline = () => setIsOfflineNow(false);
    const onOffline = () => setIsOfflineNow(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const getAccessForBook = (bookId: string): BookAccessRecord | undefined =>
    allAccess.find((a) => a.bookId === bookId && a.userId === userId);

  const upsertAccess = (record: BookAccessRecord) => {
    const exists = allAccess.some((a) => a.bookId === record.bookId && a.userId === record.userId);
    const next = exists
      ? allAccess.map((a) =>
          a.bookId === record.bookId && a.userId === record.userId ? record : a
        )
      : [record, ...allAccess];
    commitAccess(next);
  };

  const categoryOptions = useMemo(() => {
    const base = [...new Set(['Computer Science', 'Science', 'Robotics', 'Mathematics', ...allBooks.map((b) => b.category)])];
    return resolveDropdownOptions(base, categoryOverride);
  }, [allBooks, categoryOverride]);

  const filteredBooks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allBooks.filter((book) => {
      const access = getAccessForBook(book.id);
      const readable = canUserReadBook(access);
      if (shelfTab === 'shelf' && !readable) return false;
      if (shelfTab === 'offline' && (!readable || !offlineCache[book.id])) return false;
      if (selectedCategory !== 'All' && book.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        book.title.toLowerCase().includes(q) ||
        book.author.toLowerCase().includes(q) ||
        book.description.toLowerCase().includes(q)
      );
    });
  }, [allBooks, allAccess, offlineCache, shelfTab, selectedCategory, searchTerm, userId]);

  const handleBuyBook = (book: DigitalBookItem) => {
    const record: BookAccessRecord = {
      bookId: book.id,
      userId,
      accessType: 'bought',
      acquiredAt: new Date().toISOString(),
      pricePaidZar: book.isFree ? 0 : book.priceZar,
      lastChapterIndex: 0,
      lastPageIndex: 0,
      bookmarks: [],
    };
    upsertAccess(record);
    setNotice(
      book.isFree
        ? `"${book.title}" added to My Bookshelf. Open it inside the Protected Book Reader.`
        : `Purchased "${book.title}" (${formatZar(book.priceZar)}). Ready in the Protected Book Reader.`
    );
  };

  const handleBorrowBook = (book: DigitalBookItem) => {
    const due = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const record: BookAccessRecord = {
      bookId: book.id,
      userId,
      accessType: 'borrowed',
      acquiredAt: new Date().toISOString(),
      dueDate: due,
      pricePaidZar: 0,
      lastChapterIndex: 0,
      lastPageIndex: 0,
      bookmarks: [],
    };
    upsertAccess(record);
    setNotice(
      `Borrowed "${book.title}" for 14 days (due ${new Date(due).toLocaleDateString()}). Accessible only via the Protected Book Reader.`
    );
  };

  const handleReturnBook = (book: DigitalBookItem) => {
    commitAccess(allAccess.filter((a) => !(a.bookId === book.id && a.userId === userId)));
    if (offlineCache[book.id]) {
      const nextCache = { ...offlineCache };
      delete nextCache[book.id];
      setOfflineCache(nextCache);
      saveOfflineBookCache(nextCache);
    }
    if (readerBookId === book.id) setReaderBookId(null);
    setNotice(`Returned "${book.title}" and removed offline copy.`);
  };

  const handleToggleOfflineSave = (book: DigitalBookItem) => {
    const access = getAccessForBook(book.id);
    if (!canUserReadBook(access)) {
      setNotice('Buy or borrow this book first before saving it for offline reading.');
      return;
    }
    const nextCache = { ...offlineCache };
    if (nextCache[book.id]) {
      delete nextCache[book.id];
      setOfflineCache(nextCache);
      saveOfflineBookCache(nextCache);
      upsertAccess({ ...access!, savedOffline: false, savedOfflineAt: undefined });
      setNotice(`Removed offline reader copy of "${book.title}".`);
    } else {
      nextCache[book.id] = book;
      setOfflineCache(nextCache);
      saveOfflineBookCache(nextCache);
      upsertAccess({
        ...access!,
        savedOffline: true,
        savedOfflineAt: new Date().toISOString(),
      });
      setNotice(
        `Saved "${book.title}" for offline reading inside the Protected Book Reader.`
      );
    }
  };

  const handleOpenReader = (book: DigitalBookItem) => {
    const access = getAccessForBook(book.id);
    if (!canUserReadBook(access)) {
      setNotice(
        `Locked: "${book.title}" can only be opened inside the Book Reader after buying or borrowing.`
      );
      return;
    }
    setReaderBookId(book.id);
    setReaderChapterIdx(access?.lastChapterIndex || 0);
    setReaderPageIdx(access?.lastPageIndex || 0);
  };

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nbTitle.trim()) return;
    const price = Math.max(0, Number(nbPrice) || 0);
    const created: DigitalBookItem = {
      id: `lib-${Date.now().toString(36)}`,
      title: nbTitle.trim(),
      author: nbAuthor.trim() || activeUser?.displayName || 'School Educator',
      category: nbCategory,
      pages: Math.max(10, Math.round(nbChapterBody.length / 80) || 24),
      format: 'Protected Reader',
      rating: 5.0,
      priceZar: price,
      isFree: price === 0,
      curriculumTag: 'School Publication',
      description: nbDesc.trim() || 'Published exclusively inside the SteamHub Protected Book Reader.',
      chapters: [
        {
          id: 'ch-1',
          title: nbChapterTitle.trim() || 'Chapter 1: Foundations',
          pages: [
            nbChapterBody.trim() ||
              'Welcome to this protected digital publication. Read and bookmark chapters securely inside the SteamHub Book Reader.',
          ],
        },
      ],
    };
    commitBooks([created, ...allBooks]);
    setNbTitle('');
    setNbAuthor('');
    setNbDesc('');
    setNbChapterBody('');
    setShowAddBook(false);
    setNotice(`Published "${created.title}" to the Digital E-Library.`);
  };

  // Reader derived state (strict access check)
  const readerAccess = readerBookId ? getAccessForBook(readerBookId) : undefined;
  const readerBook =
    readerBookId && canUserReadBook(readerAccess)
      ? allBooks.find((b) => b.id === readerBookId) || offlineCache[readerBookId] || null
      : null;

  const activeChapter = readerBook
    ? readerBook.chapters[readerChapterIdx] || readerBook.chapters[0]
    : null;
  const activePageText = activeChapter
    ? activeChapter.pages[readerPageIdx] || activeChapter.pages[0] || ''
    : '';
  const bookmarkKey = `${readerChapterIdx}:${readerPageIdx}`;
  const isBookmarked = Boolean(readerAccess?.bookmarks?.includes(bookmarkKey));
  const progressPct = readerBook
    ? computeBookProgressPct(readerBook, readerChapterIdx, readerPageIdx)
    : 0;

  const persistReaderPosition = (nextCh: number, nextPg: number) => {
    setReaderChapterIdx(nextCh);
    setReaderPageIdx(nextPg);
    if (readerAccess) {
      upsertAccess({
        ...readerAccess,
        lastChapterIndex: nextCh,
        lastPageIndex: nextPg,
      });
    }
  };

  const handleToggleBookmark = () => {
    if (!readerAccess) return;
    const prev = new Set(readerAccess.bookmarks || []);
    if (prev.has(bookmarkKey)) prev.delete(bookmarkKey);
    else prev.add(bookmarkKey);
    upsertAccess({ ...readerAccess, bookmarks: [...prev] });
  };

  const handlePrevPage = () => {
    if (!readerBook) return;
    if (readerPageIdx > 0) {
      persistReaderPosition(readerChapterIdx, readerPageIdx - 1);
    } else if (readerChapterIdx > 0) {
      const prevCh = readerChapterIdx - 1;
      const lastPg = Math.max(0, readerBook.chapters[prevCh].pages.length - 1);
      persistReaderPosition(prevCh, lastPg);
    }
  };

  const handleNextPage = () => {
    if (!readerBook || !activeChapter) return;
    if (readerPageIdx < activeChapter.pages.length - 1) {
      persistReaderPosition(readerChapterIdx, readerPageIdx + 1);
    } else if (readerChapterIdx < readerBook.chapters.length - 1) {
      persistReaderPosition(readerChapterIdx + 1, 0);
    }
  };

  const myShelfCount = allBooks.filter((b) => canUserReadBook(getAccessForBook(b.id))).length;
  const offlineCount = allBooks.filter(
    (b) => canUserReadBook(getAccessForBook(b.id)) && Boolean(offlineCache[b.id])
  ).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Digital E-Library &amp; Protected Offline Book Reader
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Buy or borrow curriculum e-books for {activeSchool?.name || 'SteamHub'}. Books are locked and can <strong>only</strong> be read inside the protected Book Reader (online or saved offline).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isOfflineNow && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 px-3 py-1.5 text-xs font-semibold">
              <WifiOff className="w-3.5 h-3.5" /> Offline Mode
            </span>
          )}
          {canManageCatalog && (
            <button
              type="button"
              onClick={() => setShowAddBook((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Book
            </button>
          )}
        </div>
      </div>

      {/* Add Book Admin Form */}
      {canManageCatalog && showAddBook && (
        <form
          onSubmit={handleCreateBook}
          className="rounded-xl border border-[#3B5BDB]/30 bg-white dark:bg-[#131C31] p-5 space-y-3 text-xs"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Publish Protected E-Book
          </h2>
          <div className="grid sm:grid-cols-4 gap-3">
            <input
              required
              value={nbTitle}
              onChange={(e) => setNbTitle(e.target.value)}
              placeholder="Book title"
              className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            />
            <input
              value={nbAuthor}
              onChange={(e) => setNbAuthor(e.target.value)}
              placeholder="Author"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            />
            <input
              type="number"
              min={0}
              value={nbPrice}
              onChange={(e) => setNbPrice(e.target.value)}
              placeholder="Price ZAR (0 = Free)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono"
            />
            <select
              value={nbCategory}
              onChange={(e) => setNbCategory(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            >
              {categoryOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              value={nbDesc}
              onChange={(e) => setNbDesc(e.target.value)}
              placeholder="Short summary description"
              className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            />
            <input
              value={nbChapterTitle}
              onChange={(e) => setNbChapterTitle(e.target.value)}
              placeholder="Chapter 1 title"
              className="sm:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            />
            <textarea
              rows={3}
              value={nbChapterBody}
              onChange={(e) => setNbChapterBody(e.target.value)}
              placeholder="Chapter 1 readable text (visible only inside the Protected Book Reader)…"
              className="sm:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddBook(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[#3B5BDB] text-white font-semibold cursor-pointer"
            >
              Publish Book
            </button>
          </div>
        </form>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 dark:text-emerald-300 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Shelf Tabs + Search + Category Filter */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(
              [
                { id: 'catalog', label: `Catalog (${allBooks.length})` },
                { id: 'shelf', label: `My Bookshelf (${myShelfCount})` },
                { id: 'offline', label: `Saved Offline (${offlineCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setShelfTab(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  shelfTab === tab.id
                    ? 'bg-white dark:bg-[#131C31] text-[#3B5BDB] dark:text-[#7493FF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" aria-hidden="true" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search books, authors…"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#3B5BDB] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            All
          </button>
          {categoryOptions.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                selectedCategory === cat.value
                  ? 'bg-[#3B5BDB] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Book Grid */}
      {filteredBooks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500">
          {shelfTab === 'shelf'
            ? 'No bought or borrowed books yet. Visit the Catalog to acquire a book for the Protected Book Reader.'
            : shelfTab === 'offline'
            ? 'No books saved offline yet. Open a bought or borrowed book and click "Save Offline".'
            : 'No books match your search.'}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-5">
          {filteredBooks.map((book) => {
            const access = getAccessForBook(book.id);
            const hasAccess = canUserReadBook(access);
            const isSavedOffline = Boolean(offlineCache[book.id]);
            const pct = access
              ? computeBookProgressPct(
                  book,
                  access.lastChapterIndex || 0,
                  access.lastPageIndex || 0
                )
              : 0;

            return (
              <div
                key={book.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/60 text-[#3B5BDB] dark:text-[#7493FF]">
                        {categoryOptions.find((c) => c.value === book.category)?.label || book.category}
                      </span>
                      {hasAccess ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                          {access?.accessType === 'bought' ? 'Owned' : 'Borrowed (14d)'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          <Lock className="w-2.5 h-2.5" /> Reader Locked
                        </span>
                      )}
                      {isSavedOffline && hasAccess && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
                          <WifiOff className="w-2.5 h-2.5" /> Saved Offline
                        </span>
                      )}
                    </div>

                    <span className="flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-500 shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-500" aria-hidden="true" />
                      {book.rating}
                    </span>
                  </div>

                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {book.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    By {book.author} · {book.pages} pages · {book.chapters.length} chapters
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {book.description}
                  </p>
                  {hasAccess && (
                    <div className="pt-1 space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-slate-500">
                        <span>Reading progress</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#3B5BDB]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-500 font-mono font-semibold">
                    {book.isFree ? 'Free Edition' : formatZar(book.priceZar)}
                  </div>

                  {!hasAccess ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleBorrowBook(book)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" /> Borrow (14d)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBuyBook(book)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer shadow-xs"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {book.isFree ? 'Claim Free' : `Buy ${formatZar(book.priceZar)}`}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleOfflineSave(book)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          isSavedOffline
                            ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <WifiOff className="w-3.5 h-3.5" />
                        {isSavedOffline ? 'Remove Offline' : 'Save Offline'}
                      </button>
                      {access?.accessType === 'borrowed' && (
                        <button
                          type="button"
                          onClick={() => handleReturnBook(book)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Return
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenReader(book)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer shadow-xs"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Open Book Reader
                      </button>
                    </div>
                  )}
                </div>
                {canManageCatalog && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => commitBooks(allBooks.filter((b) => b.id !== book.id))}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-500 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Delete from catalog
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Protected Book Reader Modal — No raw download, no external links, right-click blocked, watermarked */}
      {readerBook && activeChapter && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Protected Book Reader: ${readerBook.title}`}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="w-full max-w-5xl h-[92vh] rounded-2xl border border-slate-700 overflow-hidden shadow-2xl flex flex-col bg-white dark:bg-[#0F172A]">
            {/* Reader Top Bar */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowToc((v) => !v)}
                  className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {showToc ? 'Hide TOC' : 'Chapters'}
                </button>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {readerBook.title}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>Protected Reader Only</span>
                    <span>· {progressPct}% read</span>
                    {offlineCache[readerBook.id] && (
                      <span className="text-amber-600 dark:text-amber-300 font-semibold">
                        · Offline Ready
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setReaderFontSize(sz)}
                    className={`px-2 py-1 rounded text-[11px] font-bold uppercase cursor-pointer ${
                      readerFontSize === sz
                        ? 'bg-[#3B5BDB] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
                {(['paper', 'sepia', 'night'] as const).map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    onClick={() => setReaderTheme(tm)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                      readerTheme === tm
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tm}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold cursor-pointer ${
                    isBookmarked
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                  {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                </button>
                <button
                  type="button"
                  onClick={() => setReaderBookId(null)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-slate-200 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Close
                </button>
              </div>
            </div>

            {/* Reader Body */}
            <div className="flex-1 flex overflow-hidden">
              {showToc && (
                <aside className="w-56 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] overflow-y-auto p-3 space-y-1.5 hidden sm:block">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
                    Table of Contents
                  </div>
                  {readerBook.chapters.map((ch, idx) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => persistReaderPosition(idx, 0)}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs cursor-pointer ${
                        idx === readerChapterIdx
                          ? 'bg-[#3B5BDB] text-white font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ch.title}
                    </button>
                  ))}
                  {readerAccess?.bookmarks && readerAccess.bookmarks.length > 0 && (
                    <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2">
                        Bookmarks ({readerAccess.bookmarks.length})
                      </div>
                      {readerAccess.bookmarks.map((bm) => {
                        const [cStr, pStr] = bm.split(':');
                        const ci = Number(cStr) || 0;
                        const pi = Number(pStr) || 0;
                        return (
                          <button
                            key={bm}
                            type="button"
                            onClick={() => persistReaderPosition(ci, pi)}
                            className="w-full text-left px-2 py-1 rounded text-[11px] text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                          >
                            Ch {ci + 1}, Page {pi + 1}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </aside>
              )}

              <div
                className={`relative flex-1 overflow-y-auto select-none p-6 sm:p-10 ${
                  readerTheme === 'sepia'
                    ? 'bg-[#FBF3E4] text-[#3B2F20]'
                    : readerTheme === 'night'
                    ? 'bg-[#0B1120] text-slate-200'
                    : 'bg-white text-slate-900'
                }`}
                onCopy={(e) => e.preventDefault()}
              >
                {/* Dynamic diagonal watermark */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none fixed inset-0 z-10 overflow-hidden opacity-[0.06] flex flex-wrap items-center justify-center gap-12 -rotate-12 text-xs font-mono uppercase tracking-widest"
                >
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <span key={idx}>
                      {activeUser?.displayName || 'Licensed Reader'} · {activeUser?.email || 'SteamHub'} · {activeSchool?.name || 'Academy'}
                    </span>
                  ))}
                </div>

                <div className="relative z-20 max-w-2xl mx-auto space-y-5">
                  <div className="border-b border-current/15 pb-3">
                    <div className="text-[11px] font-mono opacity-60">
                      Chapter {readerChapterIdx + 1} of {readerBook.chapters.length} · Page {readerPageIdx + 1} of {activeChapter.pages.length}
                    </div>
                    <h2 className="mt-1 text-xl font-bold">{activeChapter.title}</h2>
                  </div>

                  <div
                    className={`whitespace-pre-line leading-relaxed ${
                      readerFontSize === 'sm'
                        ? 'text-sm'
                        : readerFontSize === 'lg'
                        ? 'text-lg'
                        : 'text-base'
                    }`}
                  >
                    {activePageText}
                  </div>
                </div>
              </div>
            </div>

            {/* Reader Footer Navigation */}
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handlePrevPage}
                disabled={readerChapterIdx === 0 && readerPageIdx === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Previous Page
              </button>
              <span className="text-[11px] font-mono text-slate-500">
                Protected viewer · Downloads disabled · {activeUser?.email || 'Verified Reader'}
              </span>
              <button
                type="button"
                onClick={handleNextPage}
                disabled={
                  readerChapterIdx >= readerBook.chapters.length - 1 &&
                  readerPageIdx >= activeChapter.pages.length - 1
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next Page <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
