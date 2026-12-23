import React, { useState, useEffect } from 'react';
import { SavedScoreboardSnapshot, StudentSubmission } from '../types/submission';
import {
  getAllSubmissions,
  fetchServerSubmissions,
  deleteSubmission,
  clearSubmissions,
  calculateClassStats,
  exportSubmissionsToCSV,
  subscribeToLiveSubmissions,
  resolveSubmissionExamPaper,
  detectSubmissionExamMeta,
  getSubmissionServerAuthRequired,
} from '../services/submissionService';
import {
  getLocalSavedScoreboards,
  fetchSavedScoreboards,
  subscribeSavedScoreboards,
  updateSavedScoreboardMeta,
  deleteSavedScoreboard,
} from '../services/savedScoreboardService';
import {
  SaveScoreboardModal,
  SavedScoreboardsPanel,
} from './SavedScoreboardsPanel';
import {
  Download,
  Printer,
  Search,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  BarChart3,
  BookOpen,
  RefreshCw,
  Bell,
  Sparkles,
  Wifi,
  Lock,
  Unlock,
  StopCircle,
  AlertTriangle,
  FileText,
  Eye,
  X,
  HelpCircle,
  BookmarkCheck,
  Archive,
  Save,
} from 'lucide-react';
import { AuthUser } from '../types/auth';
import { authService } from '../services/authService';
import {
  subscribeRealtimeEvent,
  notifyLocalDomainChange,
} from '../services/realtimeSyncService';
import { isRegularTestExam } from '../utils/scoring';

interface ManagedExamSession {
  examId: string;
  examCode: string;
  examTitle: string;
  className?: string;
  teacherUsername?: string;
  teacherName?: string;
  isClosed: boolean;
  closedAt?: string;
  updatedAt?: string;
  timestampMs: number;
}

interface ActiveSessionLock {
  isClosed: boolean;
  closedAt?: string;
  closedAtMs?: number;
  closedBy?: string;
  closedByName?: string;
  examId?: string;
  examCode?: string;
  teacherUsername?: string;
  scope?: 'single' | 'all_teacher';
  reason?: string;
}

interface AdminScoreDashboardProps {
  currentUser?: AuthUser | null;
  onOpenLogin?: (reason?: string) => void;
}

export const AdminScoreDashboard: React.FC<AdminScoreDashboardProps> = ({
  currentUser,
  onOpenLogin,
}) => {
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const isTeacherOrAdmin = Boolean(
    currentUser && (currentUser.role === 'teacher' || currentUser.role === 'admin')
  );
  const [examCategoryFilter, setExamCategoryFilter] = useState<
    'all' | 'tn_thpt' | 'regular_all' | 'regular_10' | 'regular_11' | 'regular_12'
  >('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedExamCode, setSelectedExamCode] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'scoreDesc' | 'scoreAsc' | 'timeDesc'>('timeDesc');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [newlyAddedId, setNewlyAddedId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(new Date());
  const [viewingSubmission, setViewingSubmission] = useState<StudentSubmission | null>(null);
  const [paperFilter, setPaperFilter] = useState<'all' | 'wrong' | 'correct'>('all');
  const [liveAlert, setLiveAlert] = useState<{
    studentName: string;
    studentClass: string;
    totalScore: number;
    submittedAt: string;
    teacherUsername?: string;
    teacherName?: string;
    examCode?: string;
    isRegularTest?: boolean;
    examGrade?: '10' | '11' | '12';
  } | null>(null);
  const liveAlertTimerRef = React.useRef<number | null>(null);
  const [managedSessions, setManagedSessions] = useState<ManagedExamSession[]>([]);
  const [activeSessionLocks, setActiveSessionLocks] = useState<ActiveSessionLock[]>([]);
  const [isEndSessionModalOpen, setIsEndSessionModalOpen] = useState<boolean>(false);
  const [endSessionTarget, setEndSessionTarget] = useState<string>('__all__');
  const [isEndingSession, setIsEndingSession] = useState<boolean>(false);
  const [isReopeningSession, setIsReopeningSession] = useState<boolean>(false);
  const [sessionActionFeedback, setSessionActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [selectedSubmissionIds, setSelectedSubmissionIds] = useState<string[]>([]);
  const [isClearDataModalOpen, setIsClearDataModalOpen] = useState<boolean>(false);
  const [clearDataScope, setClearDataScope] = useState<'selected' | 'filtered' | 'mine'>('filtered');
  const [isClearingData, setIsClearingData] = useState<boolean>(false);
  const [clearDataError, setClearDataError] = useState<string | null>(null);
  const [dashboardView, setDashboardView] = useState<'live' | 'saved'>('live');
  const [savedScoreboards, setSavedScoreboards] = useState<SavedScoreboardSnapshot[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState<boolean>(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState<boolean>(false);
  const [selectedSavedSnapshotId, setSelectedSavedSnapshotId] = useState<string | null>(null);
  const [requiresServerReauth, setRequiresServerReauth] = useState<boolean>(() =>
    getSubmissionServerAuthRequired()
  );

  useEffect(() => {
    const handleAuthStatus = (ev: Event) => {
      const detail = (ev as CustomEvent<{ requiresAuth?: boolean }>)?.detail;
      if (detail && typeof detail.requiresAuth === 'boolean') {
        setRequiresServerReauth(detail.requiresAuth);
      }
    };
    window.addEventListener('submission_auth_status', handleAuthStatus);
    return () => {
      window.removeEventListener('submission_auth_status', handleAuthStatus);
    };
  }, []);

  const fetchManagedSessions = React.useCallback(async () => {
    if (!currentUser?.username) {
      setManagedSessions([]);
      setActiveSessionLocks([]);
      return;
    }
    try {
      const qs = new URLSearchParams();
      qs.set('teacher', currentUser.username);
      const queryStr = qs.toString();
      const res = await fetch(
        `/api/assignments/sessions${queryStr ? `?${queryStr}` : ''}`,
        {
          cache: 'no-store',
          headers: authService.getAuthHeaders(),
        }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setManagedSessions(Array.isArray(data.sessions) ? data.sessions : []);
        setActiveSessionLocks(Array.isArray(data.activeLocks) ? data.activeLocks : []);
      }
    } catch {
      // Ignore transient network errors
    }
  }, [currentUser?.username]);

  useEffect(() => {
    fetchManagedSessions();
    const unsubEnded = subscribeRealtimeEvent('exam_session_ended', () => {
      fetchManagedSessions();
      window.setTimeout(() => {
        fetchServerSubmissions(true)
          .then((list) => {
            setSubmissions(list);
            setLastSyncedAt(new Date());
          })
          .catch(() => {});
      }, 1400);
    });
    const unsubReopened = subscribeRealtimeEvent('exam_session_reopened', () => {
      fetchManagedSessions();
    });
    const unsubAssign = subscribeRealtimeEvent('assignment_updated', () => {
      fetchManagedSessions();
    });
    return () => {
      unsubEnded();
      unsubReopened();
      unsubAssign();
    };
  }, [fetchManagedSessions]);

  const normalizeAccountKey = (u?: string) =>
    String(u || '')
      .trim()
      .replace(/^@+/, '')
      .toLowerCase();

  const handleManualRefresh = async () => {
    setIsSyncing(true);
    try {
      const list = await fetchServerSubmissions(true);
      setSubmissions(list);
      setLastSyncedAt(new Date());
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!currentUser) {
      setSubmissions([]);
      setLiveAlert(null);
      return;
    }

    const currentUserKey = normalizeAccountKey(currentUser.username);

    // 1. Initial fast local load (strictly scoped to current user)
    setSubmissions(
      getAllSubmissions().filter((s) => normalizeAccountKey(s.teacherUsername) === currentUserKey)
    );

    // 2. Real-time multi-device subscription (SSE + Polling Fallback)
    const unsubscribe = subscribeToLiveSubmissions(
      (newSub) => {
        const subTeacherKey = normalizeAccountKey(newSub.teacherUsername);
        // Chỉ cập nhật và thông báo đúng bài nộp của học sinh thuộc tài khoản này giao đề
        if (!subTeacherKey || subTeacherKey !== currentUserKey) {
          return;
        }

        setSubmissions((prev) => [newSub, ...prev.filter((s) => s.id !== newSub.id)]);

        const meta = detectSubmissionExamMeta(newSub);
        setNewlyAddedId(newSub.id);
        setLiveAlert({
          studentName: newSub.studentName,
          studentClass: newSub.studentClass,
          totalScore: newSub.totalScore,
          submittedAt: newSub.submittedAt,
          teacherUsername: newSub.teacherUsername,
          teacherName: newSub.teacherName,
          examCode: newSub.examCode,
          isRegularTest: meta.isRegularTest,
          examGrade: meta.examGrade,
        });
        setLastSyncedAt(new Date());
        if (liveAlertTimerRef.current) {
          window.clearTimeout(liveAlertTimerRef.current);
        }
        liveAlertTimerRef.current = window.setTimeout(() => setLiveAlert(null), 9000);
      },
      (syncedList) => {
        setSubmissions(
          syncedList.filter((s) => normalizeAccountKey(s.teacherUsername) === currentUserKey)
        );
        setLastSyncedAt(new Date());
      }
    );

    return () => {
      if (liveAlertTimerRef.current) {
        window.clearTimeout(liveAlertTimerRef.current);
      }
      unsubscribe();
    };
  }, [currentUser?.username, currentUser?.token]);

  useEffect(() => {
    if (!currentUser) {
      setSavedScoreboards([]);
      setSelectedSavedSnapshotId(null);
      return;
    }
    setSavedScoreboards(getLocalSavedScoreboards());
    const unsubSaved = subscribeSavedScoreboards((list) => {
      setSavedScoreboards(list);
    });
    return () => {
      unsubSaved();
    };
  }, [currentUser?.username, currentUser?.token]);

  const handleRefreshSavedScoreboards = async () => {
    setIsLoadingSaved(true);
    try {
      const list = await fetchSavedScoreboards(true);
      setSavedScoreboards(list);
    } finally {
      setIsLoadingSaved(false);
    }
  };

  const handleUpdateSavedMeta = async (id: string, updates: { title: string; note?: string }) => {
    const res = await updateSavedScoreboardMeta(id, updates);
    if (res.success) {
      setSavedScoreboards(res.list);
      setSessionActionFeedback({
        type: 'success',
        message: res.message || 'Đã cập nhật thông tin bảng điểm đã lưu.',
      });
    } else {
      setSessionActionFeedback({
        type: 'error',
        message: res.message || 'Không thể cập nhật bảng điểm đã lưu.',
      });
    }
  };

  const handleDeleteSavedSnapshot = async (id: string) => {
    const res = await deleteSavedScoreboard(id);
    if (res.success) {
      setSavedScoreboards(res.list);
      setSessionActionFeedback({
        type: 'success',
        message: res.message || 'Đã xóa bảng điểm khỏi kho lưu trữ.',
      });
    } else {
      setSessionActionFeedback({
        type: 'error',
        message: res.message || 'Không thể xóa bảng điểm đã lưu.',
      });
    }
  };

  const myAccountSubmissions = React.useMemo(() => {
    if (!currentUser) return [];
    const targetUser = normalizeAccountKey(currentUser.username);
    return submissions.filter((s) => normalizeAccountKey(s.teacherUsername) === targetUser);
  }, [submissions, currentUser]);

  const baseSubmissions = myAccountSubmissions;

  const categoryCounts = React.useMemo(() => {
    let tn = 0;
    let regAll = 0;
    let reg10 = 0;
    let reg11 = 0;
    let reg12 = 0;
    baseSubmissions.forEach((s) => {
      const meta = detectSubmissionExamMeta(s);
      if (meta.isRegularTest) {
        regAll += 1;
        if (meta.examGrade === '10') reg10 += 1;
        else if (meta.examGrade === '11') reg11 += 1;
        else if (meta.examGrade === '12') reg12 += 1;
      } else {
        tn += 1;
      }
    });
    return { all: baseSubmissions.length, tn, regAll, reg10, reg11, reg12 };
  }, [baseSubmissions]);

  const categoryFilteredSubmissions = React.useMemo(() => {
    if (examCategoryFilter === 'all') return baseSubmissions;
    return baseSubmissions.filter((s) => {
      const meta = detectSubmissionExamMeta(s);
      if (examCategoryFilter === 'tn_thpt') return !meta.isRegularTest;
      if (examCategoryFilter === 'regular_all') return meta.isRegularTest;
      if (examCategoryFilter === 'regular_10') return meta.isRegularTest && meta.examGrade === '10';
      if (examCategoryFilter === 'regular_11') return meta.isRegularTest && meta.examGrade === '11';
      if (examCategoryFilter === 'regular_12') return meta.isRegularTest && meta.examGrade === '12';
      return true;
    });
  }, [baseSubmissions, examCategoryFilter]);

  // Unique classes and exam codes for filtering
  const availableClasses = Array.from(
    new Set(categoryFilteredSubmissions.map((s) => s.studentClass))
  ).filter(Boolean);
  const availableExamCodes = Array.from(
    new Set(categoryFilteredSubmissions.map((s) => s.examCode))
  ).filter(Boolean);

  // Filtered and sorted submissions
  const filteredSubmissions = categoryFilteredSubmissions
    .filter((s) => {
      const matchClass = selectedClass === 'all' || s.studentClass === selectedClass;
      const matchExam = selectedExamCode === 'all' || s.examCode === selectedExamCode;
      const matchSearch =
        searchQuery === '' ||
        s.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.studentId && s.studentId.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchClass && matchExam && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'scoreDesc') return b.totalScore - a.totalScore;
      if (sortBy === 'scoreAsc') return a.totalScore - b.totalScore;
      return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
    });

  const stats = calculateClassStats(filteredSubmissions);

  useEffect(() => {
    const validIds = new Set(submissions.map((s) => s.id));
    setSelectedSubmissionIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [submissions]);

  const selectedIdSet = React.useMemo(
    () => new Set(selectedSubmissionIds),
    [selectedSubmissionIds]
  );

  const selectedFilteredIds = React.useMemo(
    () => filteredSubmissions.filter((s) => selectedIdSet.has(s.id)).map((s) => s.id),
    [filteredSubmissions, selectedIdSet]
  );

  const allFilteredSelected =
    filteredSubmissions.length > 0 && selectedFilteredIds.length === filteredSubmissions.length;

  const toggleSelectSubmission = (id: string) => {
    setSelectedSubmissionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredSubmissions.map((s) => s.id));
      setSelectedSubmissionIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedSubmissionIds((prev) => {
        const next = new Set(prev);
        filteredSubmissions.forEach((s) => next.add(s.id));
        return Array.from(next);
      });
    }
  };

  const openClearDataModal = (preferredScope?: 'selected' | 'filtered' | 'mine') => {
    if (!currentUser) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản để xóa dữ liệu bài làm!');
      return;
    }
    setClearDataError(null);
    if (preferredScope) {
      setClearDataScope(preferredScope);
    } else if (selectedSubmissionIds.length > 0) {
      setClearDataScope('selected');
    } else if (
      filteredSubmissions.length > 0 &&
      filteredSubmissions.length < myAccountSubmissions.length
    ) {
      setClearDataScope('filtered');
    } else {
      setClearDataScope('mine');
    }
    setIsClearDataModalOpen(true);
  };

  const getClearTargetCount = (scope: 'selected' | 'filtered' | 'mine'): number => {
    if (scope === 'selected') return selectedSubmissionIds.length;
    if (scope === 'filtered') return filteredSubmissions.length;
    return myAccountSubmissions.length;
  };

  const handleConfirmClearData = async () => {
    if (!currentUser) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản để xóa dữ liệu bài làm!');
      return;
    }
    setClearDataError(null);
    setIsClearingData(true);

    try {
      let result: {
        success: boolean;
        deletedCount: number;
        data: StudentSubmission[];
        message?: string;
      };

      if (clearDataScope === 'selected') {
        if (selectedSubmissionIds.length === 0) {
          setClearDataError('Vui lòng chọn ít nhất một bài làm trong bảng trước khi xóa.');
          return;
        }
        result = await clearSubmissions({ scope: 'ids', ids: selectedSubmissionIds });
      } else if (clearDataScope === 'filtered') {
        const filteredIds = filteredSubmissions.map((s) => s.id);
        if (filteredIds.length === 0) {
          setClearDataError('Không có dữ liệu bài làm nào trong danh sách đang lọc.');
          return;
        }
        result = await clearSubmissions({ scope: 'ids', ids: filteredIds });
      } else {
        result = await clearSubmissions({ scope: 'mine' });
      }

      if (!result.success) {
        setClearDataError(result.message || 'Không thể xóa dữ liệu bài làm. Vui lòng thử lại!');
        return;
      }

      setSubmissions(result.data);
      const remainingIds = new Set(result.data.map((s) => s.id));
      setSelectedSubmissionIds((prev) => prev.filter((id) => remainingIds.has(id)));
      if (viewingSubmission && !remainingIds.has(viewingSubmission.id)) {
        setViewingSubmission(null);
      }
      setLastSyncedAt(new Date());
      setIsClearDataModalOpen(false);
      setSessionActionFeedback({
        type: 'success',
        message:
          result.message ||
          `Đã xóa thành công ${result.deletedCount} dữ liệu bài làm khỏi bảng điểm.`,
      });
    } finally {
      setIsClearingData(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!currentUser) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản để xóa kết quả bài thi!');
      return;
    }
    const updated = await deleteSubmission(id);
    setSubmissions(updated);
    setSelectedSubmissionIds((prev) => prev.filter((x) => x !== id));
    setDeleteConfirmId(null);
    if (viewingSubmission?.id === id) {
      setViewingSubmission(null);
    }
  };

  const handleExportCSV = () => {
    if (!currentUser) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản để xuất file bảng điểm Excel CSV!');
      return;
    }
    exportSubmissionsToCSV(filteredSubmissions, selectedClass === 'all' ? 'ToanTruong' : selectedClass);
  };

  const handlePrint = () => {
    if (!currentUser) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản để in bảng điểm!');
      return;
    }
    window.print();
  };

  // Merge available exam codes from submissions and active QR assignments for the End Session modal
  const endSessionOptions = React.useMemo(() => {
    const map = new Map<
      string,
      { examCode: string; examId?: string; examTitle: string; isClosed: boolean }
    >();
    managedSessions.forEach((s) => {
      const code = String(s.examCode || s.examId || '').trim();
      if (!code) return;
      map.set(code.toLowerCase(), {
        examCode: code,
        examId: s.examId,
        examTitle: s.examTitle || `Mã đề ${code}`,
        isClosed: s.isClosed,
      });
    });
    availableExamCodes.forEach((code) => {
      const key = String(code || '').trim().toLowerCase();
      if (!key) return;
      if (!map.has(key)) {
        const locked = activeSessionLocks.some(
          (l) =>
            l.isClosed &&
            (l.scope === 'all_teacher' ||
              String(l.examCode || '').trim().toLowerCase() === key ||
              String(l.examId || '').trim().toLowerCase() === key)
        );
        map.set(key, {
          examCode: code,
          examTitle: `Mã đề ${code}`,
          isClosed: locked,
        });
      }
    });
    return Array.from(map.values());
  }, [managedSessions, availableExamCodes, activeSessionLocks]);

  // Determine whether the current filtered view (or teacher's sessions) has a finalized/locked session
  const activeFinalizedLock = React.useMemo(() => {
    const selCodeNorm =
      selectedExamCode !== 'all' ? selectedExamCode.trim().toLowerCase() : '';
    const matchingLocks = activeSessionLocks.filter((lock) => {
      if (!lock.isClosed) return false;
      if (!selCodeNorm) return true;
      if (lock.scope === 'all_teacher') return true;
      return (
        String(lock.examCode || '').trim().toLowerCase() === selCodeNorm ||
        String(lock.examId || '').trim().toLowerCase() === selCodeNorm
      );
    });
    if (matchingLocks.length > 0) return matchingLocks[0];

    const closedSession = managedSessions.find((s) => {
      if (!s.isClosed) return false;
      if (!selCodeNorm) return true;
      return (
        String(s.examCode || '').trim().toLowerCase() === selCodeNorm ||
        String(s.examId || '').trim().toLowerCase() === selCodeNorm
      );
    });
    if (closedSession) {
      return {
        isClosed: true,
        closedAt: closedSession.closedAt,
        examCode: closedSession.examCode,
        examId: closedSession.examId,
        teacherUsername: closedSession.teacherUsername,
        scope: 'single' as const,
      };
    }
    return null;
  }, [activeSessionLocks, managedSessions, selectedExamCode]);

  const openEndSessionModal = () => {
    if (!currentUser) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản Giáo viên hoặc Quản trị viên để kết thúc bài thi sớm!');
      return;
    }
    if (!isTeacherOrAdmin) {
      setSessionActionFeedback({
        type: 'error',
        message: 'Chỉ tài khoản Giáo viên hoặc Quản trị viên mới có quyền kết thúc bài thi sớm.',
      });
      return;
    }
    setSessionActionFeedback(null);
    if (selectedExamCode !== 'all') {
      setEndSessionTarget(selectedExamCode);
    } else if (endSessionOptions.length === 1) {
      setEndSessionTarget(endSessionOptions[0].examCode);
    } else {
      setEndSessionTarget('__all__');
    }
    setIsEndSessionModalOpen(true);
  };

  const handleConfirmEndSession = async () => {
    if (!currentUser || !isTeacherOrAdmin) return;
    setIsEndingSession(true);
    setSessionActionFeedback(null);
    try {
      const closeAllForTeacher = endSessionTarget === '__all__';
      const matchedOpt = !closeAllForTeacher
        ? endSessionOptions.find(
            (o) => o.examCode.toLowerCase() === endSessionTarget.toLowerCase()
          )
        : undefined;

      const payload: Record<string, any> = {
        closeAllForTeacher,
        teacherUsername: currentUser.username,
        closedByName: currentUser.fullName || currentUser.username,
        reason: 'Giáo viên đã kết thúc bài thi sớm và chốt danh sách Bảng Điểm cuối cùng.',
      };
      if (!closeAllForTeacher) {
        payload.examCode = matchedOpt?.examCode || endSessionTarget;
        if (matchedOpt?.examId) payload.examId = matchedOpt.examId;
      }

      const res = await fetch('/api/assignments/end-session', {
        method: 'POST',
        headers: authService.getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setSessionActionFeedback({
          type: 'error',
          message:
            data?.message || 'Không thể kết thúc bài thi lúc này. Vui lòng thử lại!',
        });
        return;
      }

      setIsEndSessionModalOpen(false);
      setSessionActionFeedback({
        type: 'success',
        message:
          data?.message ||
          'Đã kết thúc bài thi sớm, dừng đồng hồ đếm ngược, tự động thu bài học sinh và khóa link QR thành công!',
      });
      notifyLocalDomainChange('exam_session_ended', data.data);
      await fetchManagedSessions();

      // Refresh submissions immediately and again after auto-collected student devices finish posting
      const refreshOnce = async () => {
        try {
          const list = await fetchServerSubmissions(true);
          setSubmissions(list);
          setLastSyncedAt(new Date());
        } catch {
          // ignore
        }
      };
      refreshOnce();
      window.setTimeout(refreshOnce, 1800);
      window.setTimeout(refreshOnce, 4500);
    } catch {
      setSessionActionFeedback({
        type: 'error',
        message: 'Lỗi kết nối máy chủ khi gửi lệnh kết thúc bài thi sớm.',
      });
    } finally {
      setIsEndingSession(false);
    }
  };

  const handleReopenSession = async (examCode?: string, examId?: string) => {
    if (!currentUser || !isTeacherOrAdmin) {
      onOpenLogin?.('Vui lòng đăng nhập tài khoản Giáo viên hoặc Quản trị viên để mở lại link QR!');
      return;
    }
    setIsReopeningSession(true);
    setSessionActionFeedback(null);
    try {
      const reopenAllForTeacher = !examCode && !examId;
      const res = await fetch('/api/assignments/reopen-session', {
        method: 'POST',
        headers: authService.getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          examCode: examCode || undefined,
          examId: examId || undefined,
          teacherUsername: currentUser.username,
          reopenAllForTeacher,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setSessionActionFeedback({
          type: 'error',
          message: data?.message || 'Không thể mở lại link QR lúc này.',
        });
        return;
      }
      setSessionActionFeedback({
        type: 'success',
        message: 'Đã mở khóa lại link QR phòng thi. Học sinh có thể tiếp tục quét mã vào làm bài.',
      });
      notifyLocalDomainChange('exam_session_reopened', data.data);
      await fetchManagedSessions();
    } catch {
      setSessionActionFeedback({
        type: 'error',
        message: 'Lỗi kết nối máy chủ khi mở lại link QR.',
      });
    } finally {
      setIsReopeningSession(false);
    }
  };

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}p ${s.toString().padStart(2, '0')}s`;
  };

  const activeExamPaper = viewingSubmission ? resolveSubmissionExamPaper(viewingSubmission) : null;

  if (!currentUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              Bảng Điểm Riêng Tư Theo Tài Khoản Giao Đề
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Đăng nhập để xem Bảng Điểm riêng của bạn
            </h1>
            <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              Bảng điểm chỉ đồng bộ kết quả học sinh từ các đề do chính tài khoản của bạn giao và chỉ mình bạn nhìn thấy. Vui lòng đăng nhập để theo dõi điểm số theo thời gian thực.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onOpenLogin?.('Vui lòng đăng nhập tài khoản để xem Bảng Điểm riêng của bạn!')
            }
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Đăng nhập tài khoản ngay</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-7">
      {/* Top Banner and Actions */}
      <div className="space-y-4 border-b border-slate-200 pb-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase tracking-wide mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Trung Tâm Quản Lý Giáo Viên &amp; Khảo Thí</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
              Bảng Điểm &amp; Lưu Trữ Bài Làm Học Sinh
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Theo dõi phổ điểm, kết quả thi và xem lại chi tiết toàn bộ bài làm của từng học sinh nộp về hệ thống.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 shrink-0">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
              <Wifi className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Đồng bộ điểm &amp; bài làm trực tiếp</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Cập nhật: {lastSyncedAt.toLocaleTimeString('vi-VN')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          {(!currentUser || isTeacherOrAdmin) && (
            <button
              type="button"
              onClick={openEndSessionModal}
              className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm border border-rose-700 cursor-pointer whitespace-nowrap"
              title="Dừng đồng hồ đếm ngược, tự động thu bài học sinh chưa kịp nộp, khóa link QR và chốt Bảng Điểm cuối cùng"
            >
              <StopCircle className="w-4 h-4 text-white shrink-0" />
              <span className="truncate">Kết thúc bài thi</span>
            </button>
          )}
          <button
            type="button"
            disabled={myAccountSubmissions.length === 0}
            onClick={() => setIsSaveModalOpen(true)}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm border border-emerald-800 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            title={
              myAccountSubmissions.length > 0
                ? 'Lưu cố định bảng điểm hiện tại vào kho lưu trữ để xem lại bất cứ lúc nào'
                : 'Chưa có bài làm nào để lưu bảng điểm'
            }
          >
            <Save className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">Lưu Bảng Điểm</span>
          </button>
          <button
            onClick={handleManualRefresh}
            disabled={isSyncing}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs disabled:opacity-50 cursor-pointer whitespace-nowrap"
            title="Làm mới bảng điểm từ máy chủ trung tâm"
          >
            <RefreshCw className={`w-4 h-4 text-emerald-700 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Đang tải...' : 'Làm Mới'}</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-bold text-emerald-950 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs border border-emerald-300 cursor-pointer whitespace-nowrap"
            title="Tải bảng điểm kèm bài làm Excel (file CSV tiếng Việt)"
          >
            <Download className="w-4 h-4 text-emerald-800 shrink-0" />
            <span className="truncate">Xuất Excel</span>
          </button>
          <button
            onClick={handlePrint}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-slate-600 shrink-0" />
            <span className="truncate">In Bảng Điểm</span>
          </button>
          <button
            type="button"
            onClick={() => openClearDataModal()}
            className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
            title="Xóa dữ liệu bài làm của học sinh thuộc tài khoản của bạn"
          >
            <Trash2 className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">Xóa Dữ Liệu</span>
          </button>
        </div>
      </div>

      {/* Server Session Verification Warning Banner */}
      {requiresServerReauth && (
        <div className="bg-amber-50 border-2 border-amber-400 rounded-xl px-4 py-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong className="font-extrabold block">
                Phiên đăng nhập chưa được máy chủ xác thực đồng bộ
              </strong>
              <span className="text-xs text-amber-900">
                Hiện đang hiển thị điểm đã lưu trên máy này. Vui lòng đăng nhập lại tài khoản để nhận điểm bài làm mới nhất của học sinh từ các thiết bị khác.
              </span>
            </div>
          </div>
          {onOpenLogin && (
            <button
              type="button"
              onClick={() =>
                onOpenLogin('Vui lòng đăng nhập lại để xác thực phiên và đồng bộ toàn bộ Bảng Điểm từ máy chủ!')
              }
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shrink-0 cursor-pointer shadow-2xs"
            >
              Đăng Nhập Lại Để Đồng Bộ
            </button>
          )}
        </div>
      )}

      {/* Feedback Banner for Session End / Reopen */}
      {sessionActionFeedback && (
        <div
          className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold shadow-2xs ${
            sessionActionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {sessionActionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            )}
            <span>{sessionActionFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setSessionActionFeedback(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100 px-2 py-0.5 rounded"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Finalized Scoreboard & Locked QR Session Status Banner */}
      {activeFinalizedLock && (
        <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wider">
                  Đã Kết Thúc Bài Thi & Chốt Bảng Điểm Cuối Cùng
                </span>
                {activeFinalizedLock.closedAt && (
                  <span className="text-xs font-semibold text-rose-800">
                    Chốt lúc {new Date(activeFinalizedLock.closedAt).toLocaleString('vi-VN')}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-rose-950 leading-relaxed font-medium">
                {activeFinalizedLock.scope === 'all_teacher'
                  ? 'Tất cả link QR phiên thi của bạn đã được khóa.'
                  : `Link QR Mã đề ${activeFinalizedLock.examCode || activeFinalizedLock.examId || ''} đã được khóa.`}{' '}
                Đồng hồ đếm ngược đã dừng, bài làm chưa nộp đã được tự động thu về và danh sách hiện tại gồm{' '}
                <strong>{filteredSubmissions.length} bài thi</strong> đã được chốt.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất Excel Chốt Điểm</span>
            </button>
            {isTeacherOrAdmin && (
              <button
                type="button"
                disabled={isReopeningSession}
                onClick={() =>
                  handleReopenSession(
                    activeFinalizedLock.scope === 'all_teacher'
                      ? undefined
                      : activeFinalizedLock.examCode,
                    activeFinalizedLock.scope === 'all_teacher'
                      ? undefined
                      : activeFinalizedLock.examId
                  )
                }
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer transition-colors disabled:opacity-50"
                title="Mở khóa lại link QR để học sinh có thể quét mã vào thi tiếp"
              >
                <Unlock className="w-3.5 h-3.5 text-rose-700" />
                <span>{isReopeningSession ? 'Đang mở lại...' : 'Mở lại link QR'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Account Scoreboard Scope Banner (Riêng tư tuyệt đối theo tài khoản giao đề) */}
      <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 text-white rounded-2xl p-4 sm:p-5 shadow-md border border-emerald-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-bold">
            <Lock className="w-3.5 h-3.5 text-amber-300" />
            <span>Bảng Điểm Riêng Tư · Chỉ Tài Khoản Giao Đề Nhìn Thấy</span>
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-white">
            Bảng Điểm Riêng Của Tài Khoản: {currentUser.fullName}{' '}
            <span className="font-mono text-emerald-300 text-sm">(@{currentUser.username})</span>
          </h2>
          <p className="text-xs text-emerald-100/90 leading-relaxed">
            Chỉ cập nhật điểm số và bài làm học sinh từ các đề do <strong>@{currentUser.username}</strong> giao qua Mã QR / Link trực tiếp — hoàn toàn tách biệt và chỉ mình bạn nhìn thấy.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 bg-emerald-950/80 px-4 py-2.5 rounded-xl border border-emerald-700">
          <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="text-xs font-bold text-emerald-100">Học sinh của @{currentUser.username}:</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-mono font-extrabold bg-amber-400 text-slate-950">
            {myAccountSubmissions.length}
          </span>
        </div>
      </div>

      {/* Mode Switcher: Live Scoreboard vs Saved Scoreboards Archive */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setDashboardView('live')}
            className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
              dashboardView === 'live'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Wifi className={`w-4 h-4 shrink-0 ${dashboardView === 'live' ? 'text-emerald-300' : 'text-emerald-700'}`} />
            <span className="truncate">Trực Tiếp</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                dashboardView === 'live'
                  ? 'bg-emerald-950 text-amber-300'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {myAccountSubmissions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardView('saved')}
            className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap ${
              dashboardView === 'saved'
                ? 'bg-emerald-800 text-white shadow-xs'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Archive className={`w-4 h-4 shrink-0 ${dashboardView === 'saved' ? 'text-amber-300' : 'text-emerald-700'}`} />
            <span className="truncate">Đã Lưu</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums ${
                dashboardView === 'saved'
                  ? 'bg-emerald-950 text-amber-300'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {savedScoreboards.length}
            </span>
          </button>
        </div>

        <div className="text-[11px] text-slate-500 px-2 hidden lg:flex items-center gap-1.5">
          <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>Bảng điểm đã lưu được lưu giữ lâu dài để mở xem lại bất cứ lúc nào</span>
        </div>
      </div>

      {dashboardView === 'saved' ? (
        <SavedScoreboardsPanel
          savedScoreboards={savedScoreboards}
          isLoading={isLoadingSaved}
          currentUser={currentUser}
          selectedSnapshotId={selectedSavedSnapshotId}
          onSelectSnapshot={setSelectedSavedSnapshotId}
          onRefresh={handleRefreshSavedScoreboards}
          onViewSubmission={(sub) => {
            setPaperFilter('all');
            setViewingSubmission(sub);
          }}
          onUpdateMeta={handleUpdateSavedMeta}
          onDelete={handleDeleteSavedSnapshot}
          onOpenSaveModal={() => setIsSaveModalOpen(true)}
          canSaveCurrent={myAccountSubmissions.length > 0}
        />
      ) : (
        <>
      {/* Live Sync Alert Banner when any student submits */}
      {liveAlert && (
        <div className="bg-emerald-50 border-2 border-emerald-500 rounded-xl p-4 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm animate-pulse">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-900 bg-emerald-200/80 px-2 py-0.5 rounded">
                  ✓ Vừa đồng bộ bài làm mới của học sinh
                </span>
                {liveAlert.isRegularTest && (
                  <span className="text-xs font-extrabold text-rose-900 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded">
                    KTTX{liveAlert.examGrade ? ` Lớp ${liveAlert.examGrade}` : ''}
                    {liveAlert.examCode ? ` · Mã ${liveAlert.examCode}` : ''}
                  </span>
                )}
                {liveAlert.teacherUsername && (
                  <span className="text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded font-mono">
                    Tài khoản giao bài: @{liveAlert.teacherUsername}
                  </span>
                )}
                <span className="text-xs text-emerald-700">
                  {new Date(liveAlert.submittedAt).toLocaleTimeString('vi-VN')}
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">
                Thí sinh <strong className="text-emerald-900">{liveAlert.studentName}</strong> (Lớp{' '}
                <strong className="text-emerald-900">{liveAlert.studentClass}</strong>) vừa nộp{' '}
                {liveAlert.isRegularTest ? (
                  <strong className="text-rose-800">
                    bài Kiểm tra thường xuyên{liveAlert.examGrade ? ` Lớp ${liveAlert.examGrade}` : ''}
                  </strong>
                ) : (
                  'bài thi'
                )}{' '}
                và đạt{' '}
                <span className="text-emerald-800 font-extrabold text-base">{liveAlert.totalScore.toFixed(2)}/10,0</span> điểm. Kết quả đã đồng bộ theo thời gian thực vào bảng điểm!
              </p>
            </div>
          </div>
          <button
            onClick={() => setLiveAlert(null)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-lg hover:bg-emerald-100/60"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Class Statistics Overview Cards (KPIs) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-emerald-50/40 p-4 sm:p-5 rounded-xl border border-emerald-200 shadow-2xs col-span-2 lg:col-span-1">
          <span className="text-emerald-800 text-xs font-bold block">Điểm Trung Bình (ĐTB)</span>
          <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-emerald-800 tabular-nums">
            {stats.averageScore.toFixed(2)}
          </div>
          <span className="text-[11px] text-emerald-700 mt-1 block">Thang điểm 10,0</span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-slate-500 text-xs font-medium block">Tổng Thí Sinh</span>
          <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
            {stats.totalStudents}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Đã lưu điểm &amp; bài làm</span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-slate-500 text-xs font-medium block">Cao Nhất / Thấp Nhất</span>
          <div className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
            <span className="text-emerald-700">{stats.highestScore.toFixed(2)}</span> /{' '}
            <span className="text-rose-700">{stats.lowestScore.toFixed(2)}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Biên độ điểm toàn lớp</span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-slate-500 text-xs font-medium block">Tỉ Lệ Đạt (≥ 5,0 đ)</span>
          <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-sky-800 tabular-nums">
            {stats.passRate}%
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Đạt chuẩn xét tốt nghiệp</span>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-slate-500 text-xs font-medium block">Tỉ Lệ Giỏi (≥ 8,0 đ)</span>
          <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-amber-700 tabular-nums">
            {stats.goodRate}%
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Điểm xét tuyển đại học</span>
        </div>
      </div>

      {/* Score Distribution Visual Histogram */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-700 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Phổ Điểm Toàn Lớp
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Phân khúc 5 mức điểm chuẩn
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1 text-center text-xs">
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100">
            <span className="text-rose-700 block font-bold text-[11px]">Dưới 5,0 đ</span>
            <strong className="text-base sm:text-lg font-mono tabular-nums text-rose-900 block mt-1">
              {stats.scoreDistribution.under5} HS
            </strong>
            <span className="text-[10px] text-rose-600 tabular-nums">
              {stats.totalStudents ? ((stats.scoreDistribution.under5 / stats.totalStudents) * 100).toFixed(0) : 0}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-amber-50 border border-amber-100">
            <span className="text-amber-700 block font-bold text-[11px]">5,0 - 6,4 đ</span>
            <strong className="text-base sm:text-lg font-mono tabular-nums text-amber-900 block mt-1">
              {stats.scoreDistribution.from5to65} HS
            </strong>
            <span className="text-[10px] text-amber-600 tabular-nums">
              {stats.totalStudents ? ((stats.scoreDistribution.from5to65 / stats.totalStudents) * 100).toFixed(0) : 0}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-sky-50 border border-sky-100">
            <span className="text-sky-700 block font-bold text-[11px]">6,5 - 7,9 đ</span>
            <strong className="text-base sm:text-lg font-mono tabular-nums text-sky-900 block mt-1">
              {stats.scoreDistribution.from65to8} HS
            </strong>
            <span className="text-[10px] text-sky-600 tabular-nums">
              {stats.totalStudents ? ((stats.scoreDistribution.from65to8 / stats.totalStudents) * 100).toFixed(0) : 0}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100">
            <span className="text-emerald-700 block font-bold text-[11px]">8,0 - 8,9 đ</span>
            <strong className="text-base sm:text-lg font-mono tabular-nums text-emerald-900 block mt-1">
              {stats.scoreDistribution.from8to9} HS
            </strong>
            <span className="text-[10px] text-emerald-600 tabular-nums">
              {stats.totalStudents ? ((stats.scoreDistribution.from8to9 / stats.totalStudents) * 100).toFixed(0) : 0}%
            </span>
          </div>

          <div className="p-3 rounded-lg bg-teal-50 border border-teal-100 col-span-2 sm:col-span-2 lg:col-span-1">
            <span className="text-teal-700 block font-bold text-[11px]">9,0 - 10,0 đ</span>
            <strong className="text-base sm:text-lg font-mono tabular-nums text-teal-900 block mt-1">
              {stats.scoreDistribution.from9to10} HS
            </strong>
            <span className="text-[10px] text-teal-600 tabular-nums">
              {stats.totalStudents ? ((stats.scoreDistribution.from9to10 / stats.totalStudents) * 100).toFixed(0) : 0}%
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3 text-xs">
        {/* Quick Exam Category / Regular Test Grade Filter */}
        <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-slate-100">
          <span className="text-slate-500 font-bold mr-1">Phân loại đề:</span>
          {(
            [
              { key: 'all', label: 'Tất cả', count: categoryCounts.all, activeCls: 'bg-slate-900 text-white border-slate-900' },
              { key: 'regular_10', label: 'KTTX Lớp 10', count: categoryCounts.reg10, activeCls: 'bg-rose-700 text-white border-rose-700' },
              { key: 'regular_11', label: 'KTTX Lớp 11', count: categoryCounts.reg11, activeCls: 'bg-amber-700 text-white border-amber-700' },
              { key: 'regular_12', label: 'KTTX Lớp 12', count: categoryCounts.reg12, activeCls: 'bg-sky-700 text-white border-sky-700' },
              { key: 'regular_all', label: 'Tất cả KTTX', count: categoryCounts.regAll, activeCls: 'bg-indigo-700 text-white border-indigo-700' },
              { key: 'tn_thpt', label: 'TN.THPT', count: categoryCounts.tn, activeCls: 'bg-emerald-700 text-white border-emerald-700' },
            ] as const
          ).map((tab) => {
            const isActive = examCategoryFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setExamCategoryFilter(tab.key);
                  setSelectedClass('all');
                  setSelectedExamCode('all');
                }}
                className={`px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? tab.activeCls
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Class Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">Lớp:</span>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="all">Tất cả các lớp ({categoryFilteredSubmissions.length})</option>
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Lớp {cls}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Code Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">Mã đề:</span>
              <select
                value={selectedExamCode}
                onChange={(e) => setSelectedExamCode(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="all">Tất cả mã đề</option>
                {availableExamCodes.map((code) => (
                  <option key={code} value={code}>
                    Mã đề {code}
                  </option>
                ))}
              </select>
            </div>

            {/* Sort By */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">Sắp xếp:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="scoreDesc">Điểm cao nhất trước</option>
                <option value="scoreAsc">Điểm thấp nhất trước</option>
                <option value="timeDesc">Mới nộp bài gần đây</option>
              </select>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên học sinh, SBD..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white text-slate-800 placeholder:text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* Thẻ Xóa Dữ Liệu Bài Làm */}
      <div className="bg-white rounded-xl border border-rose-200 shadow-2xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
            <Trash2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Xóa Dữ Liệu Bài Làm
              </h3>
              {selectedSubmissionIds.length > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200 text-[11px] font-bold">
                  Đang chọn {selectedSubmissionIds.length} bài
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Dọn dẹp điểm số và chi tiết bài làm đã lưu theo mục tích chọn, theo lớp/mã đề đang lọc hoặc toàn bộ bảng điểm (có xác nhận trước khi xóa).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {selectedSubmissionIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => openClearDataModal('selected')}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa {selectedSubmissionIds.length} bài đã chọn</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedSubmissionIds([])}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Bỏ chọn
              </button>
            </>
          )}

          <button
            type="button"
            disabled={filteredSubmissions.length === 0}
            onClick={() => openClearDataModal('filtered')}
            className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            title="Xóa toàn bộ bài làm đang hiển thị theo bộ lọc hiện tại"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>Xóa theo bộ lọc ({filteredSubmissions.length})</span>
          </button>

          {currentUser && (
            <button
              type="button"
              disabled={myAccountSubmissions.length === 0}
              onClick={() => openClearDataModal('mine')}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              title={`Xóa toàn bộ bài làm nộp về tài khoản @${currentUser.username}`}
            >
              <span>Xóa bài của @{currentUser.username} ({myAccountSubmissions.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Table: Student Score Submissions */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-3 text-center w-9">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    disabled={filteredSubmissions.length === 0}
                    aria-label="Chọn tất cả bài làm đang hiển thị"
                    className="w-3.5 h-3.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer disabled:opacity-40"
                  />
                </th>
                <th className="py-3 px-3.5 text-center">STT</th>
                <th className="py-3 px-3.5">Họ và Tên Học Sinh</th>
                <th className="py-3 px-3.5">Lớp</th>
                <th className="py-3 px-3.5">SBD</th>
                <th className="py-3 px-3.5">Mã Đề / Loại</th>
                <th className="py-3 px-3.5 text-right">
                  {examCategoryFilter.startsWith('regular')
                    ? 'Phần I (/8,0)'
                    : examCategoryFilter === 'tn_thpt'
                    ? 'Phần I (/6,0)'
                    : 'Phần I (TN)'}
                </th>
                <th className="py-3 px-3.5 text-right">
                  {examCategoryFilter.startsWith('regular')
                    ? 'Phần II (/2,0)'
                    : examCategoryFilter === 'tn_thpt'
                    ? 'Phần II (/4,0)'
                    : 'Phần II (Đ/S)'}
                </th>
                <th className="py-3 px-3.5 text-right">Tổng Điểm</th>
                <th className="py-3 px-3.5 text-center">Xếp Loại</th>
                <th className="py-3 px-3.5 text-center">Bài Làm Học Sinh</th>
                <th className="py-3 px-3.5 text-right">Thời Gian</th>
                <th className="py-3 px-3.5">Ngày Giờ Nộp</th>
                <th className="py-3 px-3.5 text-center">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-10 px-4 text-center text-slate-500">
                    {myAccountSubmissions.length === 0 ? (
                      <div className="max-w-lg mx-auto space-y-2.5">
                        <p className="font-bold text-slate-800 text-sm">
                          Chưa có bài làm nào của học sinh nộp về bảng điểm riêng của @{currentUser.username}
                        </p>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          Khi bạn nhấn nút <strong>&quot;Mã QR&quot;</strong> ở bất kỳ đề thi hoặc bài Kiểm tra thường xuyên nào để giao cho học sinh, ngay khi học sinh nộp bài, điểm số và chi tiết bài làm sẽ tự động đồng bộ theo thời gian thực về bảng điểm này.
                        </p>
                      </div>
                    ) : (
                      <span className="italic">Không tìm thấy bài nộp nào phù hợp với bộ lọc hiện tại.</span>
                    )}
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((sub, idx) => {
                  const isTopScore = sub.totalScore >= 9.0;
                  const isLowScore = sub.totalScore < 5.0;
                  const isNewlySubmitted =
                    sub.id === newlyAddedId ||
                    Date.now() - new Date(sub.submittedAt).getTime() < 300000;
                  const isChecked = selectedIdSet.has(sub.id);

                  return (
                    <tr
                      key={sub.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isChecked
                          ? 'bg-rose-50/70'
                          : isNewlySubmitted
                          ? 'bg-emerald-50/80 ring-1 ring-inset ring-emerald-300'
                          : isTopScore
                          ? 'bg-emerald-50/20'
                          : isLowScore
                          ? 'bg-rose-50/20'
                          : ''
                      }`}
                    >
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectSubmission(sub.id)}
                          aria-label={`Chọn bài làm của ${sub.studentName}`}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPaperFilter('all');
                              setViewingSubmission(sub);
                            }}
                            className="hover:text-emerald-700 hover:underline text-left font-bold"
                            title="Nhấn để xem bài làm chi tiết của học sinh"
                          >
                            {sub.studentName}
                          </button>
                          {isNewlySubmitted && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-emerald-700 text-white animate-pulse shadow-2xs">
                              <Sparkles className="w-2.5 h-2.5" /> Mới nộp
                            </span>
                          )}
                          {sub.autoSubmittedByTeacher ? (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-900 border border-rose-300 shadow-2xs"
                              title="Giáo viên đã bấm kết thúc bài thi sớm và hệ thống tự động thu bài của học sinh này"
                            >
                              Thu bài sớm (GV kết thúc)
                            </span>
                          ) : (sub.isAutoCollected || (sub.violationCount !== undefined && sub.violationCount >= 5)) ? (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider bg-rose-600 text-white shadow-2xs"
                              title="Học sinh thoát khỏi giao diện làm bài đủ 5 lần nên hệ thống tự động thu bài"
                            >
                              🚨 Tự thu bài (5/5 lần thoát)
                            </span>
                          ) : sub.violationCount !== undefined && sub.violationCount > 0 ? (
                            <span
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300"
                              title={`Học sinh thoát giao diện làm bài ${sub.violationCount}/5 lần`}
                            >
                              ⚠️ Thoát {sub.violationCount}/5 lần
                            </span>
                          ) : null}
                        </div>
                        {(sub.teacherUsername || sub.teacherName) && (
                          <div className="text-[10px] font-medium text-emerald-700 mt-0.5">
                            GV giao bài:{' '}
                            <span className="font-bold">
                              {sub.teacherName
                                ? `${sub.teacherName} (@${sub.teacherUsername || ''})`
                                : `@${sub.teacherUsername}`}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-emerald-800 whitespace-nowrap">
                        {sub.studentClass}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-slate-500">
                        {sub.studentId || '—'}
                      </td>
                      <td className="py-3 px-3.5 font-mono font-bold text-slate-700 whitespace-nowrap">
                        {(() => {
                          const rowMeta = detectSubmissionExamMeta(sub);
                          const badgeCls =
                            rowMeta.examGrade === '10'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : rowMeta.examGrade === '11'
                              ? 'bg-amber-50 text-amber-900 border-amber-200'
                              : rowMeta.examGrade === '12'
                              ? 'bg-sky-50 text-sky-900 border-sky-200'
                              : 'bg-indigo-50 text-indigo-800 border-indigo-200';
                          return (
                            <div className="flex flex-col items-start gap-0.5">
                              <span>{sub.examCode}</span>
                              {rowMeta.isRegularTest ? (
                                <span
                                  className={`font-sans text-[10px] font-bold px-1.5 py-0.2 rounded border ${badgeCls}`}
                                >
                                  KTTX{rowMeta.examGrade ? ` Lớp ${rowMeta.examGrade}` : ''}
                                </span>
                              ) : (
                                <span className="font-sans text-[10px] font-semibold px-1.5 py-0.2 rounded border bg-emerald-50 text-emerald-800 border-emerald-200">
                                  TN.THPT
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      {(() => {
                        const rowMeta = detectSubmissionExamMeta(sub);
                        return (
                          <>
                            <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                              {sub.partIScore.toFixed(2)}{' '}
                              <span className="text-[10px] text-slate-400 font-normal">
                                ({sub.partICorrectCount}/{rowMeta.partITotalCount})
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-right font-mono tabular-nums whitespace-nowrap">
                              {sub.partIIScore.toFixed(2)}{' '}
                              <span className="text-[10px] text-slate-400 font-normal">
                                ({sub.partIICorrectCount}/{rowMeta.partIITotalStatements})
                              </span>
                            </td>
                          </>
                        );
                      })()}
                      <td className="py-3 px-3.5 text-right font-mono font-extrabold text-sm tabular-nums">
                        <span
                          className={
                            isTopScore
                              ? 'text-emerald-700'
                              : isLowScore
                              ? 'text-rose-700'
                              : 'text-slate-900'
                          }
                        >
                          {sub.totalScore.toFixed(2)}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            sub.rank === 'Xuất sắc'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : sub.rank === 'Giỏi'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : sub.rank === 'Khá'
                              ? 'bg-sky-50 text-sky-800 border-sky-300'
                              : sub.rank === 'Trung bình'
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-rose-50 text-rose-800 border-rose-300'
                          }`}
                        >
                          {sub.rank}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setPaperFilter('all');
                            setViewingSubmission(sub);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 transition-colors shadow-2xs"
                          title="Xem chi tiết bài làm và đáp án của học sinh"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Xem bài làm</span>
                        </button>
                      </td>
                      <td className="py-3 px-3.5 text-right font-mono text-slate-600 whitespace-nowrap">
                        {formatSeconds(sub.timeSpentSeconds)}
                      </td>
                      <td className="py-3 px-3.5 text-slate-500 whitespace-nowrap text-[11px]">
                        {new Date(sub.submittedAt).toLocaleString('vi-VN', {
                          month: 'numeric',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        {deleteConfirmId === sub.id ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleDelete(sub.id)}
                              className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold"
                            >
                              Xóa
                            </button>
                            <button
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded text-[10px]"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setDeleteConfirmId(sub.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Xóa bài thi này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between text-xs text-slate-500">
          <span>
            Hiển thị <strong>{filteredSubmissions.length}</strong> / <strong>{submissions.length}</strong> bài nộp (Nhấn vào <strong>"Xem bài làm"</strong> để kiểm tra chi tiết từng câu của học sinh)
          </span>
          <span className="text-[11px] text-slate-400">
            Hệ thống tự động ghi nhận điểm số kèm toàn bộ bài làm của học sinh khi nộp bài
          </span>
        </div>
      </div>
        </>
      )}

      {/* Modal Lưu Bảng Điểm Vào Kho Lưu Trữ */}
      <SaveScoreboardModal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        currentUser={currentUser}
        filteredSubmissions={filteredSubmissions}
        selectedSubmissions={myAccountSubmissions.filter((s) => selectedIdSet.has(s.id))}
        allSubmissions={myAccountSubmissions}
        examCategoryFilter={examCategoryFilter}
        selectedClass={selectedClass}
        selectedExamCode={selectedExamCode}
        onSaved={(snapshot, updatedList) => {
          setSavedScoreboards(updatedList);
          setSelectedSavedSnapshotId(snapshot.id);
          setDashboardView('saved');
          setSessionActionFeedback({
            type: 'success',
            message: `Đã lưu bảng điểm "${snapshot.title}" (${snapshot.totalStudents} học sinh) vào kho lưu trữ riêng của bạn! Bạn có thể xem lại bất cứ lúc nào.`,
          });
        }}
      />

      {/* Modal Xem Chi Tiết Bài Làm Của Học Sinh */}
      {viewingSubmission && activeExamPaper && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          onClick={() => setViewingSubmission(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-emerald-950 text-white px-5 py-4 flex items-start sm:items-center justify-between gap-4 shrink-0">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-300 font-bold uppercase tracking-wider">
                  <FileText className="w-4 h-4" />
                  <span>Hồ Sơ Bài Làm Của Học Sinh • Mã Đề {viewingSubmission.examCode}</span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                  {viewingSubmission.studentName} — Lớp {viewingSubmission.studentClass}
                  {viewingSubmission.studentId ? ` (SBD: ${viewingSubmission.studentId})` : ''}
                </h2>
                <p className="text-xs text-emerald-200 mt-0.5">
                  {viewingSubmission.examTitle} • Thời gian làm: {formatSeconds(viewingSubmission.timeSpentSeconds)} • Nộp lúc:{' '}
                  {new Date(viewingSubmission.submittedAt).toLocaleString('vi-VN')}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">In bài làm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingSubmission(null)}
                  className="p-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-emerald-200 hover:text-white transition-colors"
                  title="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            {(() => {
              const partITotalCount = activeExamPaper.partIDetails.length || 24;
              const partIIQuestionCount = activeExamPaper.partIIDetails.length;
              const partIIStatementCount = activeExamPaper.partIIDetails.reduce(
                (sum, tf) => sum + (Array.isArray(tf.statements) ? tf.statements.length : 4),
                0
              );
              const isKttxSubmission = isRegularTestExam({
                id: viewingSubmission.examId,
                code: viewingSubmission.examCode,
              });
              const partIPointLabel = isKttxSubmission
                ? '1,00 điểm/câu · tối đa 8,0đ/8 câu'
                : partIIQuestionCount > 0 && partITotalCount > 0
                ? `${(Math.max(0, 10 - partIIQuestionCount) / partITotalCount).toFixed(2).replace('.', ',')} điểm/câu`
                : partITotalCount > 0
                ? `${(10 / partITotalCount).toFixed(2).replace('.', ',')} điểm/câu`
                : '0,25 điểm/câu';
              const partIPerQBadge = isKttxSubmission
                ? '+1,00đ'
                : partIIQuestionCount > 0 && partITotalCount > 0
                ? `+${(Math.max(0, 10 - partIIQuestionCount) / partITotalCount).toFixed(2).replace('.', ',')}đ`
                : partITotalCount > 0
                ? `+${(10 / partITotalCount).toFixed(2).replace('.', ',')}đ`
                : '+0,25đ';

              return (
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 bg-slate-50/60">
              {/* Summary Score Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-3.5 rounded-xl border border-emerald-200 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-500 uppercase block">
                    Tổng Điểm Bài Thi
                  </span>
                  <div className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono">
                    {viewingSubmission.totalScore.toFixed(2)} <span className="text-xs font-normal text-slate-400">/ 10,0</span>
                  </div>
                  <span className="text-[11px] font-bold text-emerald-800">
                    Xếp loại: {viewingSubmission.rank}
                  </span>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-500 uppercase block">
                    Phần I (Trắc Nghiệm)
                  </span>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                    {viewingSubmission.partIScore.toFixed(2)} đ
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Đúng <strong>{viewingSubmission.partICorrectCount}</strong> / {partITotalCount} câu
                  </span>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-500 uppercase block">
                    Phần II (Đúng / Sai)
                  </span>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono">
                    {viewingSubmission.partIIScore.toFixed(2)} đ
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Đúng <strong>{viewingSubmission.partIICorrectCount}</strong> / {partIIStatementCount || 16} ý
                  </span>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-500 uppercase block">
                    Thời Gian Hoàn Thành
                  </span>
                  <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <span>{formatSeconds(viewingSubmission.timeSpentSeconds)}</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Mã đề: <strong>{viewingSubmission.examCode}</strong>
                  </span>
                </div>
              </div>

              {/* Quick Answer Sheet (Phiếu trả lời trắc nghiệm tóm tắt) */}
              <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-emerald-700" />
                    <span>Phiếu Trả Lời Trắc Nghiệm Của Học Sinh</span>
                  </h3>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block"></span> Làm đúng
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-700">
                      <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block"></span> Làm sai / Chưa chọn
                    </span>
                  </div>
                </div>

                {/* Part I Quick Grid */}
                <div>
                  <div className="text-[11px] font-bold text-slate-600 mb-2">
                    PHẦN I: {partITotalCount} CÂU TRẮC NGHIỆM NHIỀU PHƯƠNG ÁN LỰA CHỌN ({partIPointLabel})
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-8 md:grid-cols-12 gap-2">
                    {activeExamPaper.partIDetails.map((item) => (
                      <div
                        key={item.questionId}
                        className={`p-2 rounded-lg border text-center text-xs ${
                          item.isCorrect
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-rose-50 border-rose-300 text-rose-900'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-slate-500">
                          Câu {item.questionNumber}
                        </div>
                        <div className="font-mono font-extrabold text-sm mt-0.5">
                          {item.selectedAnswer || '—'}
                        </div>
                        {!item.isCorrect && (
                          <div className="text-[10px] font-bold text-emerald-700">
                            ĐA: {item.correctAnswer}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Part II Quick Grid */}
                {partIIQuestionCount > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-600 mb-2">
                    PHẦN II: {partIIQuestionCount} CÂU TRẮC NGHIỆM ĐÚNG / SAI (
                    {isKttxSubmission ? 'Mỗi ý nhỏ đúng 0,25 điểm' : 'Tối đa 1,0 điểm/câu · Thang GD&ĐT'})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {activeExamPaper.partIIDetails.map((tf) => (
                      <div
                        key={tf.questionId}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-800">
                            Câu {tf.questionNumber} (Phần II)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-mono font-bold text-[11px]">
                            +{tf.earnedScore.toFixed(2)} đ
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                          {tf.statements.map((st) => (
                            <div
                              key={st.subId}
                              className={`p-1.5 rounded border ${
                                st.isCorrect
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                  : 'bg-rose-50 border-rose-300 text-rose-900'
                              }`}
                            >
                              <div className="font-bold text-[10px] text-slate-500">
                                Ý {st.subId})
                              </div>
                              <div className="font-extrabold">
                                {st.userChoice === null ? '—' : st.userChoice ? 'Đ' : 'S'}
                              </div>
                              {!st.isCorrect && (
                                <div className="text-[9px] font-bold text-emerald-700">
                                  ({st.correctChoice ? 'Đ' : 'S'})
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                )}
              </div>

              {/* Filter Tabs for Question Details */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
                <div className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Chi Tiết Từng Câu Hỏi & Bài Làm Của Học Sinh
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaperFilter('all')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                      paperFilter === 'all'
                        ? 'bg-emerald-800 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Tất cả câu hỏi
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaperFilter('wrong')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                      paperFilter === 'wrong'
                        ? 'bg-rose-700 text-white'
                        : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                    }`}
                  >
                    Chỉ câu làm sai
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaperFilter('correct')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                      paperFilter === 'correct'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    Chỉ câu làm đúng
                  </button>
                </div>
              </div>

              {/* Detailed Part I Questions */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 px-1">
                  I. Chi Tiết Bài Làm Phần I — Trắc Nghiệm 4 Phương Án ({partITotalCount} Câu · {partIPointLabel})
                </h4>
                {activeExamPaper.partIDetails
                  .filter((q) => {
                    if (paperFilter === 'wrong') return !q.isCorrect;
                    if (paperFilter === 'correct') return q.isCorrect;
                    return true;
                  })
                  .map((q) => (
                    <div
                      key={q.questionId}
                      className={`bg-white p-4 rounded-xl border shadow-2xs space-y-3 ${
                        q.isCorrect ? 'border-slate-200' : 'border-rose-300 bg-rose-50/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-xs sm:text-sm font-bold text-slate-900">
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-slate-900 text-white text-xs font-mono mr-2">
                            Câu {q.questionNumber}
                          </span>
                          {q.questionText}
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            q.isCorrect
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {q.isCorrect ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Đúng ({partIPerQBadge})</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5 text-rose-700" />
                              <span>Sai (0đ)</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                          const isSelected = q.selectedAnswer === optKey;
                          const isCorrectAnswer = q.correctAnswer === optKey;

                          let boxStyle = 'bg-slate-50 border-slate-200 text-slate-700';
                          if (isSelected && isCorrectAnswer) {
                            boxStyle = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold ring-1 ring-emerald-400';
                          } else if (isSelected && !isCorrectAnswer) {
                            boxStyle = 'bg-rose-50 border-rose-400 text-rose-950 font-semibold ring-1 ring-rose-400';
                          } else if (!isSelected && isCorrectAnswer) {
                            boxStyle = 'bg-emerald-50/70 border-emerald-300 text-emerald-900 font-semibold';
                          }

                          return (
                            <div
                              key={optKey}
                              className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${boxStyle}`}
                            >
                              <div>
                                <span className="font-mono font-extrabold mr-1.5">{optKey}.</span>
                                <span>{q.options[optKey]}</span>
                              </div>
                              <div className="shrink-0 flex flex-col items-end gap-0.5">
                                {isSelected && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                      isCorrectAnswer
                                        ? 'bg-emerald-700 text-white'
                                        : 'bg-rose-700 text-white'
                                    }`}
                                  >
                                    HS chọn
                                  </span>
                                )}
                                {!isSelected && isCorrectAnswer && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    Đáp án đúng
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {q.explanation && (
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-start gap-2">
                          <HelpCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          <div>
                            <strong className="text-slate-800">Giải thích:</strong> {q.explanation}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
              </div>

              {/* Detailed Part II Questions */}
              {partIIQuestionCount > 0 && (
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 px-1">
                  II. Chi Tiết Bài Làm Phần II — Trắc Nghiệm Đúng / Sai ({partIIQuestionCount} Câu - {partIIStatementCount} Ý
                  {isKttxSubmission ? ' · 0,25đ/ý nhỏ' : ''})
                </h4>
                {activeExamPaper.partIIDetails
                  .filter((tf) => {
                    if (paperFilter === 'wrong') return tf.statements.some((s) => !s.isCorrect);
                    if (paperFilter === 'correct') return tf.statements.every((s) => s.isCorrect);
                    return true;
                  })
                  .map((tf) => (
                    <div
                      key={tf.questionId}
                      className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div className="text-sm font-extrabold text-slate-900">
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded bg-emerald-900 text-white text-xs font-mono mr-2">
                            Câu {tf.questionNumber} (Phần II)
                          </span>
                          {tf.scenarioTitle}
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 font-mono font-extrabold text-xs border border-emerald-300">
                          Điểm đạt được: +{tf.earnedScore.toFixed(2)} / 1,00 đ
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200/80 leading-relaxed">
                        {tf.scenario}
                      </p>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border border-slate-200 rounded-lg overflow-hidden">
                          <thead className="bg-slate-100 text-slate-700 font-bold">
                            <tr>
                              <th className="py-2 px-3 text-left">Phát biểu (Ý a, b, c, d)</th>
                              <th className="py-2 px-3 text-center w-28">Học sinh chọn</th>
                              <th className="py-2 px-3 text-center w-28">Đáp án chuẩn</th>
                              <th className="py-2 px-3 text-center w-24">Kết quả</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {tf.statements.map((st) => (
                              <tr
                                key={st.subId}
                                className={st.isCorrect ? 'bg-white' : 'bg-rose-50/40'}
                              >
                                <td className="py-2.5 px-3 text-slate-800">
                                  <strong className="font-mono mr-1">{st.subId})</strong> {st.text}
                                  {st.explanation && (
                                    <div className="text-[11px] text-slate-500 mt-1 italic">
                                      → Giải thích: {st.explanation}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold">
                                  <span
                                    className={`px-2 py-0.5 rounded ${
                                      st.userChoice === null
                                        ? 'bg-slate-200 text-slate-600'
                                        : st.isCorrect
                                        ? 'bg-emerald-100 text-emerald-900'
                                        : 'bg-rose-100 text-rose-900'
                                    }`}
                                  >
                                    {st.userChoice === null
                                      ? 'Bỏ trống'
                                      : st.userChoice
                                      ? 'Đúng'
                                      : 'Sai'}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center font-bold text-emerald-800">
                                  {st.correctChoice ? 'Đúng' : 'Sai'}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  {st.isCorrect ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                      <CheckCircle2 className="w-3.5 h-3.5" /> Đúng
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                                      <XCircle className="w-3.5 h-3.5" /> Sai
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
              </div>
              )}
            </div>
              );
            })()}

            {/* Modal Footer */}
            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
              <span className="text-slate-500">
                Bài làm được lưu trữ tự động kèm theo điểm thi của học sinh <strong>{viewingSubmission.studentName}</strong>
              </span>
              <button
                type="button"
                onClick={() => setViewingSubmission(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors"
              >
                Đóng cửa sổ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác Nhận Kết Thúc Bài Thi Sớm */}
      {isEndSessionModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isEndingSession && setIsEndSessionModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-rose-200 shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-rose-600 text-white px-5 py-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <StopCircle className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                    Xác nhận kết thúc bài thi sớm?
                  </h2>
                  <p className="text-xs text-rose-100 mt-0.5">
                    Thao tác này áp dụng tức thì cho tất cả học sinh thuộc phiên thi được chọn.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isEndingSession}
                onClick={() => setIsEndSessionModalOpen(false)}
                className="p-1 rounded-lg hover:bg-rose-700 text-rose-100 transition-colors disabled:opacity-50"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Phạm vi phiên thi cần kết thúc
                </label>
                <select
                  value={endSessionTarget}
                  onChange={(e) => setEndSessionTarget(e.target.value)}
                  disabled={isEndingSession}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="__all__">
                    Tất cả phiên thi QR đang mở của @{currentUser?.username}
                  </option>
                  {endSessionOptions.map((opt) => (
                    <option key={opt.examCode} value={opt.examCode}>
                      Mã đề {opt.examCode} — {opt.examTitle}
                      {opt.isClosed ? ' (Đã khóa)' : ' (Đang mở)'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 space-y-2">
                <div className="text-xs font-extrabold text-rose-900 uppercase tracking-wide flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Khi xác nhận, hệ thống sẽ thực hiện ngay lập tức:</span>
                </div>
                <ul className="space-y-1.5 text-xs text-rose-950 list-disc pl-5 leading-relaxed">
                  <li>
                    <strong>Dừng đồng hồ đếm ngược ngay lập tức</strong> trên tất cả thiết bị học sinh đang làm bài.
                  </li>
                  <li>
                    <strong>Tự động thu bài và chấm điểm</strong> đối với học sinh chưa kịp bấm nộp bài (nếu có).
                  </li>
                  <li>
                    <strong>Khóa link &amp; mã QR phòng thi</strong>, không cho phép học sinh vào làm thêm hoặc làm lại.
                  </li>
                  <li>
                    <strong>Chốt danh sách Bảng Điểm cuối cùng</strong> (có thể xuất Excel hoặc mở lại link QR khi cần).
                  </li>
                </ul>
              </div>

              {sessionActionFeedback?.type === 'error' && (
                <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold">
                  {sessionActionFeedback.message}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isEndingSession}
                onClick={() => setIsEndSessionModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition-colors disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isEndingSession}
                onClick={handleConfirmEndSession}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <StopCircle className="w-4 h-4" />
                <span>
                  {isEndingSession
                    ? 'Đang thu bài & khóa QR...'
                    : 'Xác nhận kết thúc bài thi ngay'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác Nhận Xóa Dữ Liệu Bài Làm */}
      {isClearDataModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isClearingData && setIsClearDataModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-rose-200 shadow-2xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-rose-600 text-white px-5 py-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold leading-tight">
                    Xóa Dữ Liệu Bài Làm
                  </h2>
                  <p className="text-xs text-rose-100 mt-0.5">
                    Chọn phạm vi dữ liệu điểm số và bài làm học sinh cần xóa khỏi bảng điểm.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isClearingData}
                onClick={() => setIsClearDataModalOpen(false)}
                className="p-1 rounded-lg hover:bg-rose-700 text-rose-100 transition-colors disabled:opacity-50"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Phạm vi dữ liệu cần xóa
                </label>

                <div className="space-y-2">
                  <label
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      clearDataScope === 'selected'
                        ? 'bg-rose-50 border-rose-400 text-rose-950'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                    } ${selectedSubmissionIds.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="clearDataScope"
                        value="selected"
                        disabled={selectedSubmissionIds.length === 0 || isClearingData}
                        checked={clearDataScope === 'selected'}
                        onChange={() => setClearDataScope('selected')}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span className="font-bold text-xs sm:text-sm">
                        Các bài làm đã tích chọn trong bảng
                      </span>
                    </span>
                    <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                      {selectedSubmissionIds.length} bài
                    </span>
                  </label>

                  <label
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                      clearDataScope === 'filtered'
                        ? 'bg-rose-50 border-rose-400 text-rose-950'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                    } ${filteredSubmissions.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="clearDataScope"
                        value="filtered"
                        disabled={filteredSubmissions.length === 0 || isClearingData}
                        checked={clearDataScope === 'filtered'}
                        onChange={() => setClearDataScope('filtered')}
                        className="text-rose-600 focus:ring-rose-500"
                      />
                      <span className="font-bold text-xs sm:text-sm">
                        Toàn bộ danh sách đang lọc hiện tại
                      </span>
                    </span>
                    <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                      {filteredSubmissions.length} bài
                    </span>
                  </label>

                  {currentUser && (
                    <label
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                        clearDataScope === 'mine'
                          ? 'bg-rose-50 border-rose-400 text-rose-950'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100/70'
                      } ${myAccountSubmissions.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="clearDataScope"
                          value="mine"
                          disabled={myAccountSubmissions.length === 0 || isClearingData}
                          checked={clearDataScope === 'mine'}
                          onChange={() => setClearDataScope('mine')}
                          className="text-rose-600 focus:ring-rose-500"
                        />
                        <span className="font-bold text-xs sm:text-sm">
                          Tất cả bài làm nộp về tài khoản @{currentUser.username}
                        </span>
                      </span>
                      <span className="font-mono font-extrabold text-xs px-2 py-0.5 rounded bg-white border border-slate-200">
                        {myAccountSubmissions.length} bài
                      </span>
                    </label>
                  )}
                </div>
              </div>

              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-xs text-rose-950 flex items-start gap-2.5 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  Thao tác này sẽ xóa vĩnh viễn{' '}
                  <strong>{getClearTargetCount(clearDataScope)} dữ liệu bài làm</strong> (bao gồm điểm số và chi tiết từng câu trả lời) khỏi bảng điểm và đồng bộ lên máy chủ. Nên xuất Excel trước nếu cần lưu trữ.
                </div>
              </div>

              {clearDataError && (
                <div className="p-3 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold">
                  {clearDataError}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isClearingData}
                onClick={() => setIsClearDataModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition-colors disabled:opacity-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isClearingData || getClearTargetCount(clearDataScope) === 0}
                onClick={handleConfirmClearData}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {isClearingData
                    ? 'Đang xóa dữ liệu...'
                    : `Xác nhận xóa (${getClearTargetCount(clearDataScope)} bài)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
