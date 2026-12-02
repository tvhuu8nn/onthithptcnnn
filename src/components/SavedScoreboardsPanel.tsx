import React, { useState, useMemo, useEffect } from 'react';
import { SavedScoreboardSnapshot, StudentSubmission } from '../types/submission';
import {
  calculateClassStats,
  detectSubmissionExamMeta,
  exportSubmissionsToCSV,
} from '../services/submissionService';
import { saveScoreboardSnapshot } from '../services/savedScoreboardService';
import { AuthUser } from '../types/auth';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  Printer,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';

interface SaveScoreboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthUser;
  filteredSubmissions: StudentSubmission[];
  selectedSubmissions: StudentSubmission[];
  allSubmissions: StudentSubmission[];
  examCategoryFilter: string;
  selectedClass: string;
  selectedExamCode: string;
  onSaved: (snapshot: SavedScoreboardSnapshot, updatedList: SavedScoreboardSnapshot[]) => void;
}

export const SaveScoreboardModal: React.FC<SaveScoreboardModalProps> = ({
  isOpen,
  onClose,
  filteredSubmissions,
  selectedSubmissions,
  allSubmissions,
  examCategoryFilter,
  selectedClass,
  selectedExamCode,
  onSaved,
}) => {
  const [scope, setScope] = useState<'filtered' | 'selected' | 'all'>('filtered');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildSuggestedTitle = (targetScope: 'filtered' | 'selected' | 'all') => {
    const today = new Date().toLocaleDateString('vi-VN');
    if (targetScope === 'all') {
      return `Bảng Điểm Toàn Bộ · ${today}`;
    }
    const parts: string[] = [];
    if (examCategoryFilter === 'regular_10') parts.push('KTTX Lớp 10');
    else if (examCategoryFilter === 'regular_11') parts.push('KTTX Lớp 11');
    else if (examCategoryFilter === 'regular_12') parts.push('KTTX Lớp 12');
    else if (examCategoryFilter === 'regular_all') parts.push('Kiểm tra thường xuyên');
    else if (examCategoryFilter === 'tn_thpt') parts.push('Thi thử TN.THPT');
    else parts.push('Bảng Điểm');

    if (selectedClass && selectedClass !== 'all') parts.push(`Lớp ${selectedClass}`);
    if (selectedExamCode && selectedExamCode !== 'all') parts.push(`Mã ${selectedExamCode}`);
    if (targetScope === 'selected') parts.push(`Đã chọn (${selectedSubmissions.length} HS)`);
    parts.push(today);
    return parts.join(' · ');
  };

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const initialScope: 'filtered' | 'selected' | 'all' =
      selectedSubmissions.length > 0
        ? 'selected'
        : filteredSubmissions.length > 0
        ? 'filtered'
        : 'all';
    setScope(initialScope);
    setTitle(buildSuggestedTitle(initialScope));
    setNote('');
  }, [isOpen]);

  if (!isOpen) return null;

  const targetList =
    scope === 'selected'
      ? selectedSubmissions
      : scope === 'filtered'
      ? filteredSubmissions
      : allSubmissions;

  const previewStats = calculateClassStats(targetList);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tên bảng điểm cần lưu.');
      return;
    }
    if (targetList.length === 0) {
      setError('Không có học sinh nào trong phạm vi đã chọn để lưu.');
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      const gradeFromFilter =
        examCategoryFilter === 'regular_10'
          ? '10'
          : examCategoryFilter === 'regular_11'
          ? '11'
          : examCategoryFilter === 'regular_12'
          ? '12'
          : undefined;

      const res = await saveScoreboardSnapshot({
        title: title.trim(),
        note: note.trim() || undefined,
        examCategory: scope === 'all' ? 'all' : examCategoryFilter,
        examGrade: scope === 'all' ? undefined : gradeFromFilter,
        className:
          scope !== 'all' && selectedClass !== 'all' ? selectedClass : undefined,
        examCode:
          scope !== 'all' && selectedExamCode !== 'all' ? selectedExamCode : undefined,
        submissions: targetList,
      });
      if (!res.success || !res.snapshot) {
        setError(res.message || 'Không thể lưu bảng điểm lúc này. Vui lòng thử lại!');
        return;
      }
      onSaved(res.snapshot, res.list);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => !isSaving && onClose()}
    >
      <div
        className="bg-white rounded-2xl border border-emerald-200 shadow-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-emerald-900 text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <BookmarkCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                Lưu Bảng Điểm Vào Kho Lưu Trữ
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Lưu cố định bảng điểm kèm bài làm chi tiết để xem lại bất cứ lúc nào.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-emerald-800 text-emerald-100 transition-colors disabled:opacity-50"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Tên bảng điểm lưu trữ <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              disabled={isSaving}
              placeholder="VD: KTTX Lớp 10A1 - Lần 1 - Học kỳ I"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Phạm vi bài làm cần lưu
            </label>
            <div className="space-y-2">
              <label
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  scope === 'filtered'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                } ${filteredSubmissions.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="saveScope"
                    value="filtered"
                    disabled={filteredSubmissions.length === 0 || isSaving}
                    checked={scope === 'filtered'}
                    onChange={() => {
                      setScope('filtered');
                      setTitle(buildSuggestedTitle('filtered'));
                    }}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-bold text-xs sm:text-sm">
                    Danh sách đang hiển thị theo bộ lọc
                  </span>
                </span>
                <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                  {filteredSubmissions.length} HS
                </span>
              </label>

              <label
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  scope === 'selected'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                } ${selectedSubmissions.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="saveScope"
                    value="selected"
                    disabled={selectedSubmissions.length === 0 || isSaving}
                    checked={scope === 'selected'}
                    onChange={() => {
                      setScope('selected');
                      setTitle(buildSuggestedTitle('selected'));
                    }}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-bold text-xs sm:text-sm">
                    Chỉ các học sinh đã tích chọn trong bảng
                  </span>
                </span>
                <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                  {selectedSubmissions.length} HS
                </span>
              </label>

              <label
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  scope === 'all'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                } ${allSubmissions.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="saveScope"
                    value="all"
                    disabled={allSubmissions.length === 0 || isSaving}
                    checked={scope === 'all'}
                    onChange={() => {
                      setScope('all');
                      setTitle(buildSuggestedTitle('all'));
                    }}
                    className="text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-bold text-xs sm:text-sm">
                    Toàn bộ bảng điểm hiện tại của tôi
                  </span>
                </span>
                <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                  {allSubmissions.length} HS
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
              Ghi chú đợt kiểm tra (tùy chọn)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={2}
              disabled={isSaving}
              placeholder="VD: Kiểm tra 15 phút tiết 3 sáng thứ Tư, lớp làm bài nghiêm túc..."
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-none"
            />
          </div>

          {targetList.length > 0 && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Tóm tắt bản lưu: <strong>{previewStats.totalStudents} học sinh</strong> · ĐTB{' '}
                  <strong>{previewStats.averageScore.toFixed(2)}</strong> · Đạt{' '}
                  <strong>{previewStats.passRate}%</strong>
                </span>
              </div>
              <span className="text-[11px] text-emerald-800">
                An toàn kể cả khi xóa bảng điểm trực tiếp
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition-colors disabled:opacity-50"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSaving || targetList.length === 0 || !title.trim()}
              className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Đang lưu bảng điểm...' : `Lưu Bảng Điểm (${targetList.length} HS)`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface SavedScoreboardsPanelProps {
  savedScoreboards: SavedScoreboardSnapshot[];
  isLoading: boolean;
  currentUser: AuthUser;
  selectedSnapshotId: string | null;
  onSelectSnapshot: (id: string | null) => void;
  onRefresh: () => void;
  onViewSubmission: (sub: StudentSubmission) => void;
  onUpdateMeta: (id: string, updates: { title: string; note?: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onOpenSaveModal: () => void;
  canSaveCurrent: boolean;
}

export const SavedScoreboardsPanel: React.FC<SavedScoreboardsPanelProps> = ({
  savedScoreboards,
  isLoading,
  currentUser,
  selectedSnapshotId,
  onSelectSnapshot,
  onRefresh,
  onViewSubmission,
  onUpdateMeta,
  onDelete,
  onOpenSaveModal,
  canSaveCurrent,
}) => {
  const [archiveSearch, setArchiveSearch] = useState('');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailSort, setDetailSort] = useState<'scoreDesc' | 'scoreAsc' | 'timeDesc'>('scoreDesc');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingSnapshot, setEditingSnapshot] = useState<SavedScoreboardSnapshot | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const activeSnapshot = useMemo(
    () => savedScoreboards.find((s) => s.id === selectedSnapshotId) || null,
    [savedScoreboards, selectedSnapshotId]
  );

  const filteredArchives = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    if (!q) return savedScoreboards;
    return savedScoreboards.filter((sb) => {
      if (sb.title.toLowerCase().includes(q)) return true;
      if (sb.note && sb.note.toLowerCase().includes(q)) return true;
      if (sb.className && sb.className.toLowerCase().includes(q)) return true;
      if (sb.examCode && sb.examCode.toLowerCase().includes(q)) return true;
      return (sb.submissions || []).some(
        (sub) =>
          sub.studentName.toLowerCase().includes(q) ||
          sub.studentClass.toLowerCase().includes(q)
      );
    });
  }, [savedScoreboards, archiveSearch]);

  const formatSeconds = (sec: number) => {
    const m = Math.floor((sec || 0) / 60);
    const s = (sec || 0) % 60;
    return `${m}p ${s.toString().padStart(2, '0')}s`;
  };

  const openEditModal = (snap: SavedScoreboardSnapshot) => {
    setEditingSnapshot(snap);
    setEditTitle(snap.title);
    setEditNote(snap.note || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSnapshot || !editTitle.trim()) return;
    setIsSavingEdit(true);
    try {
      await onUpdateMeta(editingSnapshot.id, {
        title: editTitle.trim(),
        note: editNote.trim(),
      });
      setEditingSnapshot(null);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      if (selectedSnapshotId === id) {
        onSelectSnapshot(null);
      }
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const getCategoryLabel = (snap: SavedScoreboardSnapshot) => {
    if (snap.examCategory === 'regular_10' || snap.examGrade === '10') return 'KTTX Lớp 10';
    if (snap.examCategory === 'regular_11' || snap.examGrade === '11') return 'KTTX Lớp 11';
    if (snap.examCategory === 'regular_12' || snap.examGrade === '12') return 'KTTX Lớp 12';
    if (snap.examCategory === 'regular_all') return 'Kiểm tra thường xuyên';
    if (snap.examCategory === 'tn_thpt') return 'TN.THPT';
    return null;
  };

  // DETAIL VIEW FOR A SAVED SCOREBOARD
  if (activeSnapshot) {
    const detailSubmissions = (activeSnapshot.submissions || [])
      .filter((s) => {
        const q = detailSearch.trim().toLowerCase();
        if (!q) return true;
        return (
          s.studentName.toLowerCase().includes(q) ||
          s.studentClass.toLowerCase().includes(q) ||
          (s.studentId && s.studentId.toLowerCase().includes(q)) ||
          (s.examCode && s.examCode.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (detailSort === 'scoreDesc') return b.totalScore - a.totalScore;
        if (detailSort === 'scoreAsc') return a.totalScore - b.totalScore;
        return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      });

    const detailStats = calculateClassStats(detailSubmissions);
    const catLabel = getCategoryLabel(activeSnapshot);

    return (
      <div className="space-y-6">
        {/* Detail Header */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onSelectSnapshot(null);
                setDetailSearch('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại Kho Bảng Điểm Đã Lưu</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEditModal(activeSnapshot)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                <span>Đổi tên / Ghi chú</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportSubmissionsToCSV(
                    detailSubmissions,
                    activeSnapshot.className ||
                      activeSnapshot.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 36) ||
                      'BangDiemDaLuu'
                  )
                }
                className="px-3.5 py-1.5 text-xs font-bold text-emerald-950 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors flex items-center gap-1.5 border border-emerald-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-800" />
                <span>Xuất Excel (Kèm Bài Làm)</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span>In Bảng Điểm</span>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[11px] font-extrabold uppercase tracking-wider">
                <BookmarkCheck className="w-3.5 h-3.5" />
                Bảng Điểm Đã Lưu
              </span>
              {catLabel && (
                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[11px] font-bold">
                  {catLabel}
                </span>
              )}
              {activeSnapshot.className && (
                <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 text-[11px] font-bold">
                  Lớp {activeSnapshot.className}
                </span>
              )}
              {activeSnapshot.examCode && (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-mono font-bold">
                  Mã {activeSnapshot.examCode}
                </span>
              )}
              <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Lưu lúc {new Date(activeSnapshot.savedAt).toLocaleString('vi-VN')}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {activeSnapshot.title}
            </h2>
            {activeSnapshot.note && (
              <p className="text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                {activeSnapshot.note}
              </p>
            )}
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-slate-500 text-xs font-medium block">Sĩ Số Trong Bảng</span>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
              {detailStats.totalStudents}
            </div>
          </div>
          <div className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-200 shadow-2xs">
            <span className="text-emerald-800 text-xs font-bold block">Điểm Trung Bình</span>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-emerald-800 tabular-nums">
              {detailStats.averageScore.toFixed(2)}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-slate-500 text-xs font-medium block">Cao Nhất / Thấp Nhất</span>
            <div className="mt-1.5 text-xl sm:text-2xl font-extrabold tabular-nums">
              <span className="text-emerald-700">{detailStats.highestScore.toFixed(2)}</span> /{' '}
              <span className="text-rose-700">{detailStats.lowestScore.toFixed(2)}</span>
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <span className="text-slate-500 text-xs font-medium block">Tỉ Lệ Đạt (≥ 5,0)</span>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-sky-800 tabular-nums">
              {detailStats.passRate}%
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs col-span-2 lg:col-span-1">
            <span className="text-slate-500 text-xs font-medium block">Tỉ Lệ Giỏi (≥ 8,0)</span>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-amber-700 tabular-nums">
              {detailStats.goodRate}%
            </div>
          </div>
        </div>

        {/* Distribution */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Phổ Điểm Bản Lưu
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-center text-xs">
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-100">
              <span className="text-rose-700 block font-bold text-[11px]">Dưới 5,0</span>
              <strong className="text-base font-mono tabular-nums text-rose-900 block mt-0.5">
                {detailStats.scoreDistribution.under5} HS
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
              <span className="text-amber-700 block font-bold text-[11px]">5,0 - 6,4</span>
              <strong className="text-base font-mono tabular-nums text-amber-900 block mt-0.5">
                {detailStats.scoreDistribution.from5to65} HS
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-100">
              <span className="text-sky-700 block font-bold text-[11px]">6,5 - 7,9</span>
              <strong className="text-base font-mono tabular-nums text-sky-900 block mt-0.5">
                {detailStats.scoreDistribution.from65to8} HS
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
              <span className="text-emerald-700 block font-bold text-[11px]">8,0 - 8,9</span>
              <strong className="text-base font-mono tabular-nums text-emerald-900 block mt-0.5">
                {detailStats.scoreDistribution.from8to9} HS
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-100 col-span-2 sm:col-span-2 lg:col-span-1">
              <span className="text-teal-700 block font-bold text-[11px]">9,0 - 10,0</span>
              <strong className="text-base font-mono tabular-nums text-teal-900 block mt-0.5">
                {detailStats.scoreDistribution.from9to10} HS
              </strong>
            </div>
          </div>
        </div>

        {/* Search & Sort inside Snapshot */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={detailSearch}
              onChange={(e) => setDetailSearch(e.target.value)}
              placeholder="Tìm tên học sinh, lớp, SBD hoặc mã đề trong bản lưu..."
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Sắp xếp:</span>
            <select
              value={detailSort}
              onChange={(e) => setDetailSort(e.target.value as any)}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="scoreDesc">Điểm cao → thấp</option>
              <option value="scoreAsc">Điểm thấp → cao</option>
              <option value="timeDesc">Nộp mới nhất</option>
            </select>
          </div>
        </div>

        {/* Table of Saved Submissions */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-3.5 text-center">STT</th>
                  <th className="py-3 px-3.5">Họ và Tên Học Sinh</th>
                  <th className="py-3 px-3.5">Lớp</th>
                  <th className="py-3 px-3.5">SBD</th>
                  <th className="py-3 px-3.5">Mã Đề / Loại</th>
                  <th className="py-3 px-3.5 text-right">Phần I (TN)</th>
                  <th className="py-3 px-3.5 text-right">Phần II (Đ/S)</th>
                  <th className="py-3 px-3.5 text-right">Tổng Điểm</th>
                  <th className="py-3 px-3.5 text-center">Xếp Loại</th>
                  <th className="py-3 px-3.5 text-center">Bài Làm</th>
                  <th className="py-3 px-3.5 text-right">Thời Gian</th>
                  <th className="py-3 px-3.5">Ngày Giờ Nộp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {detailSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-8 text-center text-slate-500 italic">
                      Không tìm thấy học sinh nào khớp với từ khóa tìm kiếm.
                    </td>
                  </tr>
                ) : (
                  detailSubmissions.map((sub, idx) => {
                    const meta = detectSubmissionExamMeta(sub);
                    const isTop = sub.totalScore >= 9.0;
                    const isLow = sub.totalScore < 5.0;
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3.5 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3.5 font-bold text-slate-900">
                          {sub.studentName}
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                            {sub.studentClass}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 font-mono text-slate-600">
                          {sub.studentId || '—'}
                        </td>
                        <td className="py-3 px-3.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-mono font-bold text-slate-800">
                              Mã {sub.examCode}
                            </span>
                            {meta.isRegularTest ? (
                              <span className="text-[10px] font-bold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded w-fit">
                                KTTX{meta.examGrade ? ` Lớp ${meta.examGrade}` : ''}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded w-fit">
                                TN.THPT
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono">
                          <div className="font-bold text-slate-800">{sub.partIScore.toFixed(2)}</div>
                          <div className="text-[10px] text-slate-500">
                            {sub.partICorrectCount}/{meta.partITotalCount} câu
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono">
                          <div className="font-bold text-slate-800">{sub.partIIScore.toFixed(2)}</div>
                          <div className="text-[10px] text-slate-500">
                            {sub.partIICorrectCount}/{meta.partIITotalStatements} ý
                          </div>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono">
                          <span
                            className={`text-sm font-extrabold ${
                              isTop
                                ? 'text-emerald-700'
                                : isLow
                                ? 'text-rose-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {sub.totalScore.toFixed(2)}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              sub.totalScore >= 8.0
                                ? 'bg-emerald-100 text-emerald-900'
                                : sub.totalScore >= 6.5
                                ? 'bg-sky-100 text-sky-900'
                                : sub.totalScore >= 5.0
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                          >
                            {sub.rank}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => onViewSubmission(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[11px] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Xem bài</span>
                          </button>
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {formatSeconds(sub.timeSpentSeconds)}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 tabular-nums">
                          {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Edit Title / Note Modal */}
        {editingSnapshot && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !isSavingEdit && setEditingSnapshot(null)}
          >
            <div
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Chỉnh sửa thông tin bảng điểm đã lưu</h3>
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => setEditingSnapshot(null)}
                  className="p-1 rounded hover:bg-slate-800 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveEdit} className="p-5 space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 uppercase">Tên bảng điểm</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    maxLength={160}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block font-bold text-slate-700 uppercase">Ghi chú</label>
                  <textarea
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    maxLength={500}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isSavingEdit}
                    onClick={() => setEditingSnapshot(null)}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit || !editTitle.trim()}
                    className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {isSavingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ARCHIVE LIST VIEW
  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={archiveSearch}
            onChange={(e) => setArchiveSearch(e.target.value)}
            placeholder="Tìm theo tên bảng điểm, lớp, mã đề, ghi chú hoặc tên học sinh..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-700 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Đồng bộ kho lưu trữ</span>
          </button>
          <button
            type="button"
            disabled={!canSaveCurrent}
            onClick={onOpenSaveModal}
            className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            title={
              canSaveCurrent
                ? 'Lưu bảng điểm trực tiếp hiện tại vào kho lưu trữ riêng'
                : 'Chưa có bài nộp nào trên bảng điểm trực tiếp để lưu'
            }
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu Bảng Điểm Hiện Tại</span>
          </button>
        </div>
      </div>

      {/* Empty State or Cards */}
      {filteredArchives.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Archive className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900">
            {savedScoreboards.length === 0
              ? `Kho bảng điểm đã lưu của @${currentUser.username} đang trống`
              : 'Không tìm thấy bảng điểm nào khớp với từ khóa'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            {savedScoreboards.length === 0
              ? 'Nhấn nút "Lưu Bảng Điểm" sau mỗi đợt kiểm tra để lưu cố định kết quả và chi tiết bài làm học sinh. Bạn có thể mở xem lại, xuất Excel hoặc in bất cứ lúc nào từ mọi thiết bị.'
              : 'Hãy thử nhập từ khóa khác hoặc xóa bộ lọc tìm kiếm.'}
          </p>
          {savedScoreboards.length === 0 && canSaveCurrent && (
            <button
              type="button"
              onClick={onOpenSaveModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shadow-xs cursor-pointer"
            >
              <BookmarkCheck className="w-4 h-4" />
              <span>Lưu bảng điểm hiện tại ngay</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredArchives.map((snap) => {
            const catLabel = getCategoryLabel(snap);
            return (
              <div
                key={snap.id}
                className="bg-white rounded-2xl border border-slate-200 hover:border-emerald-300 shadow-2xs hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {catLabel && (
                          <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold">
                            {catLabel}
                          </span>
                        )}
                        {snap.className && (
                          <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
                            Lớp {snap.className}
                          </span>
                        )}
                        {snap.examCode && (
                          <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-mono font-bold">
                            Mã {snap.examCode}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                        {snap.title}
                      </h3>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Lưu lúc: {new Date(snap.savedAt).toLocaleString('vi-VN')}</span>
                      </div>
                    </div>
                  </div>

                  {snap.note && (
                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-3 py-2 line-clamp-2">
                      {snap.note}
                    </p>
                  )}

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                      <span className="text-[10px] text-slate-500 block font-semibold">Sĩ số</span>
                      <strong className="text-sm font-mono font-extrabold text-slate-900 inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-slate-500" />
                        {snap.totalStudents}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200/80">
                      <span className="text-[10px] text-emerald-700 block font-semibold">ĐTB</span>
                      <strong className="text-sm font-mono font-extrabold text-emerald-800">
                        {snap.averageScore.toFixed(2)}
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-sky-50 border border-sky-200/80">
                      <span className="text-[10px] text-sky-700 block font-semibold">Đạt ≥5</span>
                      <strong className="text-sm font-mono font-extrabold text-sky-800">
                        {snap.passRate}%
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200/80">
                      <span className="text-[10px] text-amber-700 block font-semibold">Giỏi ≥8</span>
                      <strong className="text-sm font-mono font-extrabold text-amber-800">
                        {snap.goodRate}%
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSnapshot(snap.id)}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Xem Bảng Điểm</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportSubmissionsToCSV(
                          snap.submissions || [],
                          snap.className ||
                            snap.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 36) ||
                            'BangDiemDaLuu'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      title="Xuất bảng điểm kèm chi tiết bài làm ra Excel CSV"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Excel</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(snap)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                      title="Đổi tên hoặc sửa ghi chú"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {confirmDeleteId === snap.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingId === snap.id}
                          onClick={() => handleConfirmDelete(snap.id)}
                          className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === snap.id ? '...' : 'Xóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(snap.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Xóa khỏi kho lưu trữ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Title / Note Modal */}
      {editingSnapshot && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSavingEdit && setEditingSnapshot(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Chỉnh sửa thông tin bảng điểm đã lưu</h3>
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={() => setEditingSnapshot(null)}
                className="p-1 rounded hover:bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="block font-bold text-slate-700 uppercase">Tên bảng điểm</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  maxLength={160}
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block font-bold text-slate-700 uppercase">Ghi chú</label>
                <textarea
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  maxLength={500}
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => setEditingSnapshot(null)}
                  className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit || !editTitle.trim()}
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
