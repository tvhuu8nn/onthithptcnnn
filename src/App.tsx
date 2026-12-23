import React, { useState, useEffect, useCallback } from 'react';
import { Exam, UserExamAnswers, ExamResultSummary } from './types/exam';
import { MOCK_EXAMS } from './data/mockExams';
import { GRADE_10_PRACTICE_EXAMS, GRADE_10_CHAPTER_EXAMS } from './data/grade10PracticeExams';
import { GRADE_11_PRACTICE_EXAMS, GRADE_11_CHAPTER_EXAMS } from './data/grade11PracticeExams';
import { ALL_GRADE_12_CHAPTER_EXAMS } from './data/grade12ChapterExams';
import { generateRandomExam } from './data/questionBank';
import { evaluateExam } from './utils/scoring';
import {
  createUniqueShuffleSeed,
  parseStudentUrlParams,
  findBuiltinExam,
  hasExamContent,
  prepareExamForStudent,
  getSavedStudentQrAssignments,
  saveStudentQrAssignment,
  removeStudentQrAssignment,
  SavedStudentQrAssignment,
} from './utils/qrExamShare';
import { Navbar } from './components/Navbar';
import { ExamCard } from './components/ExamCard';
import { ExamRunner } from './components/ExamRunner';
import { ExamResultView } from './components/ExamResultView';
import { ChapterReviewView } from './components/ChapterReviewView';
import { MatrixGuideModal } from './components/MatrixGuideModal';
import { PrintExamModal } from './components/PrintExamModal';
import { AssignExamQRModal } from './components/AssignExamQRModal';
import { StudentEntryModal } from './components/StudentEntryModal';
import { StudentProfileCard, StudentProfile } from './components/StudentProfileCard';
import { RealtimeVisitorStatsCard } from './components/RealtimeVisitorStatsCard';
import { MistakeAnalyticsView } from './components/MistakeAnalyticsView';
import { AdminScoreDashboard } from './components/AdminScoreDashboard';
import { SheetUserManagementView } from './components/SheetUserManagementView';
import { LoginModal } from './components/LoginModal';
import { StudentSupabaseDocModal } from './components/StudentSupabaseDocModal';
import { ProvincialAndOfficialExamsView } from './components/ProvincialAndOfficialExamsView';
import {
  BUILTIN_PROVINCIAL_AND_OFFICIAL_EXAMS,
  ExternalExamItem,
} from './data/provincialAndOfficialExams';
import { recordStudentQuestionMistake, syncMistakesFromServer } from './data/mistakesAnalytics';
import {
  sendStudentScoreToAdmin,
  retrySyncSubmission,
  detectSubmissionExamMeta,
} from './services/submissionService';
import { ScoreSyncState, StudentSubmission } from './types/submission';
import { isRegularTestExam } from './utils/scoring';
import { authService, getAccountSubscriptionStatus, normalizePaymentAmount } from './services/authService';
import {
  subscribeRealtimeEvent,
  notifyLocalDomainChange,
  reconnectRealtimeStream,
} from './services/realtimeSyncService';
import { AuthUser } from './types/auth';
import {
  Sparkles,
  Layers,
  PlusCircle,
  FileSpreadsheet,
  Flame,
  X,
  Download,
  QrCode,
  Users,
  LogIn,
  KeyRound,
  Lock,
  BookOpen,
  Activity,
  BellRing,
  Clock,
  CreditCard,
  Calendar,
  Award,
  Building2,
  UploadCloud,
  FileText,
  GraduationCap,
} from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState<
    'home' | 'exams' | 'grade10' | 'grade11' | 'grade12' | 'mistakes' | 'admin' | 'users'
  >('home');
  const [tnSubTab, setTnSubTab] = useState<'reference' | 'provincial' | 'official' | 'matrix'>('reference');
  const [gradeViewMode, setGradeViewMode] = useState<'review' | 'practice'>('review');
  const [examList, setExamList] = useState<Exam[]>(MOCK_EXAMS);
  const canUserAccessUploadedExam = (exam: ExternalExamItem, user: AuthUser | null): boolean => {
    if (!exam) return false;
    const normalizeUserKey = (u?: string) =>
      String(u || '')
        .trim()
        .replace(/^@+/, '')
        .toLowerCase();
    const ownerKey = normalizeUserKey(exam.uploadedBy);
    // Riêng Thẻ Đề Tham Khảo (reference_exam): CHỈ người dùng đã đăng tài liệu và Admin thấy
    if (exam.category === 'reference_exam') {
      if (exam.isUserUploaded === false) return true;
      if (!user) return false;
      const currentKey = normalizeUserKey(user.username);
      const isUserAdmin = user.role === 'admin' || currentKey === 'admin';
      if (isUserAdmin) return true;
      return Boolean(ownerKey && ownerKey !== 'guest' && ownerKey === currentKey);
    }
    if (exam.category === 'official_past_year' || exam.isUserUploaded === false) return true;
    if (ownerKey === 'admin') return true;
    if (!user) return false;
    const currentKey = normalizeUserKey(user.username);
    const isUserAdmin = user.role === 'admin' || currentKey === 'admin';
    if (isUserAdmin) return true;
    return Boolean(ownerKey && ownerKey !== 'guest' && ownerKey === currentKey);
  };

  const [uploadedExams, setUploadedExams] = useState<ExternalExamItem[]>(() => {
    try {
      const saved = localStorage.getItem('agritech_user_uploaded_exams');
      const activeUser = authService.getCurrentUser();
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((ex) => canUserAccessUploadedExam(ex, activeUser));
        }
      }
    } catch {}
    return [];
  });
  const [lastUploadedExamsSyncAt, setLastUploadedExamsSyncAt] = useState<number>(() => Date.now());
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [userAnswers, setUserAnswers] = useState<UserExamAnswers | null>(null);
  const [examResult, setExamResult] = useState<ExamResultSummary | null>(null);
  const [scoreSyncState, setScoreSyncState] = useState<ScoreSyncState>({ status: 'idle' });
  const [lastSubmittedRecord, setLastSubmittedRecord] = useState<StudentSubmission | null>(null);
  const [isMatrixModalOpen, setIsMatrixModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printExamTarget, setPrintExamTarget] = useState<Exam>(MOCK_EXAMS[0]);
  const [examCodeFilter, setExamCodeFilter] = useState<string>('all');
  const [codeRange, setCodeRange] = useState<'all' | '101-110' | '111-120' | '121-124'>('all');
  const [randomExamAlert, setRandomExamAlert] = useState<string | null>(null);
  const [referenceUploadTrigger, setReferenceUploadTrigger] = useState<number>(0);

  // Authentication & Guest Mode state
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => authService.getCurrentUser());
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginPromptReason, setLoginPromptReason] = useState<string | null>(null);
  const [isSponsorQrModalOpen, setIsSponsorQrModalOpen] = useState(false);
  const [isDownloadRestrictedModalOpen, setIsDownloadRestrictedModalOpen] = useState(false);
  const [downloadRestrictionReason, setDownloadRestrictionReason] = useState<'default' | 'khbd_trial_blocked'>('default');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [supabaseModalDocId, setSupabaseModalDocId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('supabaseDocId');
  });

  const openVipUpgradeModal = (reason: 'default' | 'khbd_trial_blocked' = 'default') => {
    setDownloadRestrictionReason(reason);
    setIsDownloadRestrictedModalOpen(true);
  };

  const purgeUnauthorizedExamCache = (allowedIds: Set<string>) => {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('exam_data_')) continue;
        const examId = k.slice('exam_data_'.length);
        const val = localStorage.getItem(k);
        if (!allowedIds.has(examId) || (val && val.length > 80000)) {
          localStorage.removeItem(k);
        }
      }
    } catch {}
  };

  const saveUploadedListToStorage = useCallback((list: ExternalExamItem[]) => {
    try {
      const allowedIds = new Set(list.map((ex) => ex?.id).filter(Boolean) as string[]);
      purgeUnauthorizedExamCache(allowedIds);
      const lightweight = list.map(({ attachedFileDataUrl, ...rest }) => ({
        ...rest,
        hasAttachedOriginalFile: Boolean(rest.hasAttachedOriginalFile || attachedFileDataUrl),
      }));
      try {
        localStorage.setItem('agritech_user_uploaded_exams', JSON.stringify(lightweight));
      } catch {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith('exam_data_')) localStorage.removeItem(k);
        }
        localStorage.setItem('agritech_user_uploaded_exams', JSON.stringify(lightweight));
      }
      lightweight.forEach((ex) => {
        if (ex && ex.id) {
          try {
            localStorage.setItem(`exam_data_${ex.id}`, JSON.stringify(ex));
          } catch {}
        }
      });
    } catch {}
  }, []);

  const fetchAuthorizedUploadedExams = useCallback(
    async (force = false) => {
      try {
        const res = await fetch(
          `/api/uploaded-exams?_t=${Date.now()}${force ? '&force=1' : ''}`,
          {
            cache: 'no-store',
            headers: authService.getAuthHeaders(),
          }
        );
        if (!res.ok) return;
        const payload = await res.json().catch(() => null);
        if (payload?.success && Array.isArray(payload.data)) {
          const activeUser = authService.getCurrentUser();
          const authorizedList: ExternalExamItem[] = payload.data.filter((ex: ExternalExamItem) =>
            canUserAccessUploadedExam(ex, activeUser)
          );
          setUploadedExams(authorizedList);
          setLastUploadedExamsSyncAt(Date.now());
          saveUploadedListToStorage(authorizedList);
        }
      } catch {}
    },
    [saveUploadedListToStorage]
  );

  // Đồng bộ thời gian thực hạn dùng tài khoản (Tiền nộp, Ngày bắt đầu, Ngày hết hạn) từ Admin
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    const handleTrialDownloadUpdate = () => {
      setNowMs(Date.now());
    };
    window.addEventListener('free_trial_downloads_updated', handleTrialDownloadUpdate);

    const syncCurrentUserSubscription = async () => {
      const active = authService.getCurrentUser();
      if (!active) return;
      try {
        const res = await fetch(`/api/auth/users?_t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.users)) {
            const matched = data.users.find(
              (u: any) =>
                String(u.username || '').trim().toLowerCase() ===
                String(active.username || '').trim().toLowerCase()
            );
            if (matched) {
              const latestActive = authService.getCurrentUser();
              if (
                !latestActive ||
                String(latestActive.username || '').trim().toLowerCase() !==
                  String(active.username || '').trim().toLowerCase()
              ) {
                return;
              }
              if (matched.is_active === false && String(active.username).toLowerCase() !== 'admin') {
                authService.logout();
                setCurrentUser(null);
                setLoginPromptReason(
                  'Tài khoản của bạn hiện đang bị tạm khóa bởi Quản trị viên! Vui lòng liên hệ Admin để được mở lại tài khoản.'
                );
                setIsLoginModalOpen(true);
                return;
              }
              const nextRole = matched.role || latestActive.role;
              const defaultRolePay = nextRole === 'student' ? 100000 : 200000;
              const rawPayCandidate = matched.payment_amount ?? latestActive.paymentAmount;
              const rawPay =
                rawPayCandidate !== undefined && rawPayCandidate !== null
                  ? Number(rawPayCandidate)
                  : defaultRolePay;
              const candidatePay = normalizePaymentAmount(rawPay);
              const currentPay = Number(latestActive.paymentAmount ?? 0);
              const currentSubTs = Math.max(
                Number(latestActive.subscription_updated_at || 0),
                Number(latestActive.updated_at || 0)
              );
              const incomingSubTs = Number(matched.subscription_updated_at || 0);
              const incomingUpdTs = Number(matched.updated_at || 0);
              const isSilentVipDowngrade =
                currentPay > 0 &&
                candidatePay === 0 &&
                !(incomingSubTs > 0 && incomingSubTs >= currentSubTs);

              const finalPay = isSilentVipDowngrade ? currentPay : candidatePay;
              const finalStart = isSilentVipDowngrade
                ? latestActive.startDate
                : matched.start_date || latestActive.startDate;
              const finalExpires = isSilentVipDowngrade
                ? latestActive.expiresAt
                : matched.expires_at || latestActive.expiresAt;
              const finalSubTs = isSilentVipDowngrade
                ? latestActive.subscription_updated_at
                : Math.max(Number(latestActive.subscription_updated_at || 0), incomingSubTs) || undefined;
              const finalUpdTs = Math.max(Number(latestActive.updated_at || 0), incomingUpdTs) || undefined;

              const updatedUser: AuthUser = {
                ...latestActive,
                role: isSilentVipDowngrade ? latestActive.role : nextRole,
                fullName: matched.fullName || latestActive.fullName,
                className: matched.className || latestActive.className,
                paymentAmount: finalPay,
                startDate: finalStart,
                expiresAt: finalExpires,
                ...(finalUpdTs ? { updated_at: finalUpdTs } : {}),
                ...(finalSubTs ? { subscription_updated_at: finalSubTs } : {}),
              };
              authService.saveSession(updatedUser, latestActive.token);
              setCurrentUser(updatedUser);
            }
          }
        }
      } catch {}
    };

    syncCurrentUserSubscription();
    syncMistakesFromServer();

    const fetchLatestCustomExams = () => {
      fetch(`/api/custom-exams?_t=${Date.now()}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (payload?.success && Array.isArray(payload.data) && payload.data.length > 0) {
            const custom: Exam[] = payload.data;
            setExamList([...MOCK_EXAMS, ...custom.filter((c) => !MOCK_EXAMS.some((m) => m.code === c.code))]);
          }
        })
        .catch(() => {});
    };

    // Đồng bộ đề ngẫu nhiên vừa tạo trên các thiết bị khác (Android, iOS, Windows, macOS)
    fetchLatestCustomExams();

    // Đồng bộ danh sách tài liệu được phép xem/sử dụng theo đúng quyền tài khoản hiện tại
    void fetchAuthorizedUploadedExams(true);

    const unsubCustomExams = subscribeRealtimeEvent('custom_exams_updated', (payload) => {
      if (Array.isArray(payload) && payload.length > 0) {
        setExamList([...MOCK_EXAMS, ...payload.filter((c: Exam) => !MOCK_EXAMS.some((m) => m.code === c.code))]);
      } else {
        fetchLatestCustomExams();
      }
    });

    const unsubUploadedExams = subscribeRealtimeEvent('uploaded_exams_updated', () => {
      // Máy chủ chỉ phát tín hiệu cập nhật nhẹ; client tự tải lại danh sách đã lọc đúng quyền trên máy chủ (force=1)
      void fetchAuthorizedUploadedExams(true);
    });

    const unsubMistakes = subscribeRealtimeEvent('mistakes_updated', () => {
      syncMistakesFromServer();
    });

    const unsubDatauser = subscribeRealtimeEvent('datauser_updated', (payload) => {
      try {
        const active = authService.getCurrentUser();
        if (
          active &&
          payload?.user &&
          String(payload.user.username || '').trim().toLowerCase() ===
            String(active.username || '').trim().toLowerCase()
        ) {
          if (payload.user.is_active === false && String(active.username).toLowerCase() !== 'admin') {
            authService.logout();
            setCurrentUser(null);
            setLoginPromptReason(
              'Tài khoản của bạn vừa bị Quản trị viên tạm khóa! Vui lòng liên hệ Admin để được mở lại tài khoản.'
            );
            setIsLoginModalOpen(true);
            return;
          }
          const nextRole = payload.user.role || active.role;
          const defaultRolePay = nextRole === 'student' ? 100000 : 200000;
          const rawPayCandidate =
            payload.user.payment_amount ?? payload.user.paymentAmount ?? active.paymentAmount;
          const rawPay =
            rawPayCandidate !== undefined && rawPayCandidate !== null
              ? Number(rawPayCandidate)
              : defaultRolePay;
          const candidatePay = normalizePaymentAmount(rawPay);
          const currentPay = Number(active.paymentAmount ?? 0);
          const currentSubTs = Math.max(
            Number(active.subscription_updated_at || 0),
            Number(active.updated_at || 0)
          );
          const incomingSubTs = Number(payload.user.subscription_updated_at || 0);
          const incomingUpdTs = Number(payload.user.updated_at || 0);
          const isSilentVipDowngrade =
            currentPay > 0 &&
            candidatePay === 0 &&
            !(incomingSubTs > 0 && incomingSubTs >= currentSubTs);

          const updatedUser: AuthUser = {
            ...active,
            role: isSilentVipDowngrade ? active.role : nextRole,
            fullName: payload.user.fullName || active.fullName,
            className: payload.user.className || active.className,
            paymentAmount: isSilentVipDowngrade ? currentPay : candidatePay,
            startDate: isSilentVipDowngrade
              ? active.startDate
              : payload.user.start_date || payload.user.startDate || active.startDate,
            expiresAt: isSilentVipDowngrade
              ? active.expiresAt
              : payload.user.expires_at || payload.user.expiresAt || active.expiresAt,
            ...(Math.max(Number(active.updated_at || 0), incomingUpdTs) > 0
              ? { updated_at: Math.max(Number(active.updated_at || 0), incomingUpdTs) }
              : {}),
            ...(isSilentVipDowngrade
              ? active.subscription_updated_at
                ? { subscription_updated_at: active.subscription_updated_at }
                : {}
              : Math.max(Number(active.subscription_updated_at || 0), incomingSubTs) > 0
              ? { subscription_updated_at: Math.max(Number(active.subscription_updated_at || 0), incomingSubTs) }
              : {}),
          };
          authService.saveSession(updatedUser, active.token);
          setCurrentUser(updatedUser);
        } else {
          syncCurrentUserSubscription();
        }
      } catch {
        syncCurrentUserSubscription();
      }
    });

    const unsubSyncAll = subscribeRealtimeEvent('sync_all_updated', () => {
      syncCurrentUserSubscription();
      void fetchAuthorizedUploadedExams(true);
      fetchLatestCustomExams();
      syncMistakesFromServer();
    });

    return () => {
      clearInterval(timer);
      window.removeEventListener('free_trial_downloads_updated', handleTrialDownloadUpdate);
      unsubCustomExams();
      unsubUploadedExams();
      unsubMistakes();
      unsubDatauser();
      unsubSyncAll();
    };
  }, [currentUser?.username, fetchAuthorizedUploadedExams]);

  // Kết nối lại luồng SSE có xác thực mỗi khi người dùng đăng nhập / đăng xuất / đổi tài khoản
  useEffect(() => {
    reconnectRealtimeStream();
  }, [currentUser?.username, currentUser?.token]);

  // Làm mới danh sách Đề Tham Khảo / Đề Thi Thử / Đề Chính Thức ngay khi chuyển thẻ
  useEffect(() => {
    if (currentTab === 'exams' && tnSubTab !== 'matrix') {
      void fetchAuthorizedUploadedExams(true);
    }
  }, [currentTab, tnSubTab, fetchAuthorizedUploadedExams]);

  const handleOpenLoginWithReason = (reason?: string) => {
    setLoginPromptReason(reason || null);
    setIsLoginModalOpen(true);
  };

  // Persistent student profile state (Name, Class, SBD)
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() => {
    try {
      const saved = localStorage.getItem('agritech_student_profile');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to load student profile', e);
    }
    return {
      name: '',
      studentClass: '',
      studentId: '',
    };
  });

  const handleUpdateStudentProfile = (updated: StudentProfile) => {
    setStudentProfile(updated);
    try {
      localStorage.setItem('agritech_student_profile', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save student profile', e);
    }
  };

  const handleLoginSuccess = (user: AuthUser, _isFirstLogin?: boolean) => {
    setCurrentUser(user);
    setUploadedExams((prev) => {
      const allowed = prev.filter((ex) => canUserAccessUploadedExam(ex, user));
      saveUploadedListToStorage(allowed);
      return allowed;
    });
    setIsLoginModalOpen(false);
    setLoginPromptReason(null);
    if (user.role !== 'admin' && currentTab === 'users') {
      setCurrentTab('exams');
    }
    if (user.fullName) {
      handleUpdateStudentProfile({
        name: user.fullName,
        studentClass: user.className || studentProfile.studentClass || '12A1',
        studentId: user.studentId || studentProfile.studentId || user.username,
      });
    }
  };

  const handleLogout = () => {
    authService.logout();
    setCurrentUser(null);
    // Xóa ngay bộ nhớ đệm tài liệu riêng tư của tài khoản vừa đăng xuất
    setUploadedExams((prev) => {
      const publicOnly = prev.filter((ex) => canUserAccessUploadedExam(ex, null));
      saveUploadedListToStorage(publicOnly);
      return publicOnly;
    });
    if (currentTab === 'users') {
      setCurrentTab('exams');
    }
  };

  const handleUploadExamSuccess = async (newExam: ExternalExamItem) => {
    const isUserAdmin =
      currentUser?.role === 'admin' || currentUser?.username?.toLowerCase() === 'admin';
    const isUserTeacher = Boolean(
      currentUser && (currentUser.role === 'teacher' || isUserAdmin)
    );
    if (!isUserTeacher) {
      throw new Error(
        'Chỉ người dùng là Giáo viên mới được đăng tài liệu lên hệ thống!'
      );
    }
    if (newExam.category === 'official_past_year' && !isUserAdmin) {
      throw new Error(
        'Chỉ Quản trị viên (Admin) mới có quyền đăng Đề Chính Thức! Giáo viên được quyền đăng đề tại thẻ Đề Tham Khảo và Đề Thi Thử Tỉnh.'
      );
    }

    const headers = authService.getAuthHeaders({ 'Content-Type': 'application/json' });
    let savedExam: ExternalExamItem = newExam;
    let authoritativeServerList: ExternalExamItem[] | null = null;

    try {
      const res = await fetch('/api/uploaded-exams', {
        method: 'POST',
        headers,
        body: JSON.stringify({ exam: newExam }),
      });

      if (res.status === 401 || res.status === 403 || res.status === 400) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(
          errPayload?.message ||
            errPayload?.error ||
            'Không thể lưu tài liệu lên máy chủ (vui lòng kiểm tra quyền đăng nhập).'
        );
      }

      if (res.ok) {
        const payload = await res.json().catch(() => null);
        if (payload?.exam) {
          savedExam = {
            ...payload.exam,
            attachedFileDataUrl: newExam.attachedFileDataUrl,
            hasAttachedOriginalFile: Boolean(
              payload.exam.hasAttachedOriginalFile || newExam.attachedFileDataUrl
            ),
          };
        }
        if (Array.isArray(payload?.data)) {
          authoritativeServerList = payload.data;
        }
      } else if (newExam.attachedFileDataUrl) {
        // Dự phòng nếu proxy giới hạn dung lượng tệp đính kèm quá lớn: gửi bản đề đã tách câu hỏi nguyên bản không kèm chuỗi base64 tệp gốc
        const { attachedFileDataUrl: _omittedBlob, ...examWithoutHeavyBlob } = newExam;
        const retryRes = await fetch('/api/uploaded-exams', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            exam: { ...examWithoutHeavyBlob, hasAttachedOriginalFile: false },
          }),
        });
        if (retryRes.ok) {
          const retryPayload = await retryRes.json().catch(() => null);
          if (retryPayload?.exam) {
            savedExam = {
              ...retryPayload.exam,
              attachedFileDataUrl: newExam.attachedFileDataUrl,
            };
          }
          if (Array.isArray(retryPayload?.data)) {
            authoritativeServerList = retryPayload.data;
          }
        }
      }
    } catch (err: any) {
      if (err instanceof Error && err.message && !/fetch|network/i.test(err.message)) {
        throw err;
      }
    }

    setUploadedExams((prev) => {
      const baseList = authoritativeServerList
        ? authoritativeServerList.filter((ex) => canUserAccessUploadedExam(ex, currentUser))
        : prev;
      const nextList = [
        savedExam,
        ...baseList.filter((e) => e.id !== savedExam.id),
      ];
      saveUploadedListToStorage(nextList);
      return nextList;
    });
    setLastUploadedExamsSyncAt(Date.now());
    notifyLocalDomainChange('uploaded_exams_updated', {
      changedAt: Date.now(),
      category: savedExam.category,
      action: 'upsert',
    });
  };

  const handleDeleteUploadedExam = async (examId: string) => {
    if (!currentUser) {
      throw new Error('Vui lòng đăng nhập để thực hiện thao tác xóa tài liệu!');
    }

    const targetExam = uploadedExams.find((e) => e.id === examId || e.code === examId);
    const normalizeUserKey = (u?: string) =>
      String(u || '')
        .trim()
        .replace(/^@+/, '')
        .toLowerCase();
    const isUserAdmin =
      currentUser.role === 'admin' || normalizeUserKey(currentUser.username) === 'admin';
    const currentUserKey = normalizeUserKey(currentUser.username);
    const ownerKey = normalizeUserKey(targetExam?.uploadedBy);
    const isOwner = Boolean(
      currentUserKey && ownerKey && ownerKey !== 'guest' && ownerKey === currentUserKey
    );

    if (targetExam?.category === 'official_past_year' && !isUserAdmin) {
      throw new Error('Chỉ Quản trị viên (Admin) mới có quyền xóa Đề Chính Thức!');
    }
    if (targetExam && !isUserAdmin && !isOwner) {
      throw new Error(
        'Bạn không có quyền xóa tài liệu này! Chỉ Quản trị viên (Admin) và người dùng đã đăng tài liệu mới được xóa.'
      );
    }

    const res = await fetch(`/api/uploaded-exams/${encodeURIComponent(examId)}`, {
      method: 'DELETE',
      headers: authService.getAuthHeaders(),
    });

    if (!res.ok && res.status !== 404) {
      const errPayload = await res.json().catch(() => null);
      throw new Error(
        errPayload?.message ||
          errPayload?.error ||
          'Bạn không có quyền xóa tài liệu này! Chỉ Quản trị viên (Admin) và người đăng tài liệu mới được xóa.'
      );
    }

    const payload = res.ok ? await res.json().catch(() => null) : null;
    if (payload?.success && Array.isArray(payload.data)) {
      setUploadedExams(payload.data);
      saveUploadedListToStorage(payload.data);
      notifyLocalDomainChange('uploaded_exams_updated', { changedAt: Date.now() });
      return;
    }

    setUploadedExams((prev) => {
      const hasExactId = prev.some((e) => e.id === examId);
      const nextList = prev.filter((e) => (hasExactId ? e.id !== examId : e.code !== examId));
      saveUploadedListToStorage(nextList);
      return nextList;
    });
    notifyLocalDomainChange('uploaded_exams_updated', { changedAt: Date.now() });
  };

  // Online Exam QR Assignment state
  const [assignQrExam, setAssignQrExam] = useState<Exam | null>(null);
  const [studentEntryConfig, setStudentEntryConfig] = useState<{
    exam: Exam;
    className?: string;
    durationMinutes: number;
    teacherNote?: string;
  } | null>(null);
  const [currentStudentInfo, setCurrentStudentInfo] = useState<{
    name: string;
    studentClass: string;
    studentId?: string;
  } | undefined>(undefined);
  const [customExamDuration, setCustomExamDuration] = useState<number | undefined>(undefined);
  const [activeTeacherNote, setActiveTeacherNote] = useState<string | undefined>(undefined);
  const [activeAssignedTeacher, setActiveAssignedTeacher] = useState<
    { username?: string; fullName?: string } | undefined
  >(undefined);
  const [closedQrSessionNotice, setClosedQrSessionNotice] = useState<{
    examTitle?: string;
    examCode?: string;
    teacherName?: string;
    closedAt?: string;
    reason?: string;
  } | null>(null);
  const [savedQrAssignments, setSavedQrAssignments] = useState<SavedStudentQrAssignment[]>(() =>
    getSavedStudentQrAssignments()
  );
  const [activeExamShuffleMeta, setActiveExamShuffleMeta] = useState<{
    rawExam: Exam;
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
  } | null>(null);
  const [isLoadingQrExam, setIsLoadingQrExam] = useState<boolean>(false);

  // Check URL query/hash/path parameters OR active server assignment for student arriving via QR code on Smartphone / PC
  useEffect(() => {
    const studentParams = parseStudentUrlParams();
    if (studentParams && studentParams.isStudentMode) {
      if (studentParams.teacherUsername || studentParams.teacherName) {
        setActiveAssignedTeacher({
          username: studentParams.teacherUsername,
          fullName: studentParams.teacherName,
        });
      }

      const matchedExam: Exam | undefined =
        findBuiltinExam(studentParams.examId) ||
        findBuiltinExam(studentParams.code) ||
        findBuiltinExam(studentParams.customCode);

      const visitShuffleSeed = createUniqueShuffleSeed(
        studentParams.examId || studentParams.code || studentParams.customCode || 'qr'
      );

      if (matchedExam) {
        const existingSavedAssign = !studentParams.teacherUsername
          ? getSavedStudentQrAssignments().find(
              (item) =>
                item.config?.teacherUsername &&
                (String(item.exam?.id || '').toLowerCase() === String(matchedExam.id || '').toLowerCase() ||
                  String(item.exam?.code || '').toLowerCase() === String(matchedExam.code || '').toLowerCase())
            )
          : undefined;
        const resolvedInitialTeacherUser =
          studentParams.teacherUsername || existingSavedAssign?.config?.teacherUsername || undefined;
        const resolvedInitialTeacherName =
          studentParams.teacherName || existingSavedAssign?.config?.teacherName || undefined;
        if (!studentParams.teacherUsername && (resolvedInitialTeacherUser || resolvedInitialTeacherName)) {
          setActiveAssignedTeacher({
            username: resolvedInitialTeacherUser,
            fullName: resolvedInitialTeacherName,
          });
        }

        const initialShouldShuffle = studentParams.shuffleQuestions !== false;
        const initialShuffleOptions = studentParams.shuffleOptions !== false;
        const initialExam = prepareExamForStudent(
          matchedExam,
          initialShouldShuffle,
          visitShuffleSeed,
          initialShuffleOptions
        );
        const initialDuration =
          studentParams.durationMinutes || initialExam.durationMinutes || 50;

        // Lưu vĩnh viễn đề gốc đã giao qua mã QR (để các lượt thi lại sau này tự xáo trộn mới hoàn toàn)
        setSavedQrAssignments(
          saveStudentQrAssignment(matchedExam, {
            examId: matchedExam.id,
            examCode: matchedExam.code,
            className: studentParams.className,
            durationMinutes: initialDuration,
            shuffleQuestions: initialShouldShuffle,
            shuffleOptions: initialShuffleOptions,
            showSolutionsAfterSubmit: studentParams.showSolutionsAfterSubmit !== false,
            teacherNote: studentParams.teacherNote,
            teacherUsername: resolvedInitialTeacherUser,
            teacherName: resolvedInitialTeacherName,
          })
        );

        setActiveExamShuffleMeta({
          rawExam: matchedExam,
          shuffleQuestions: initialShouldShuffle,
          shuffleOptions: initialShuffleOptions,
        });
        // Mở thẳng đúng đề đã giao vào ExamRunner (đồng bộ 100% nội dung đề với mã QR)
        setActiveExam(initialExam);
        setCustomExamDuration(initialDuration);
        setActiveTeacherNote(studentParams.teacherNote);
        setStudentEntryConfig(null);
        setCurrentStudentInfo((prev) => ({
          name: prev?.name || studentProfile.name || '',
          studentClass:
            studentParams.className ||
            prev?.studentClass ||
            studentProfile.studentClass ||
            '12A1',
          studentId: prev?.studentId || studentProfile.studentId || '',
        }));
      }

      // Đồng bộ thêm thông tin cấu hình phòng thi (hoặc đề tùy chỉnh/tải lên từ thiết bị khác) trên server
      if (!matchedExam) {
        setIsLoadingQrExam(true);
      }

      const candidateLookupKeys = Array.from(
        new Set(
          [
            studentParams.examId,
            studentParams.customCode,
            studentParams.code,
          ]
            .map((k) => String(k || '').trim())
            .filter(Boolean)
        )
      );
      if (candidateLookupKeys.length === 0) {
        candidateLookupKeys.push('active');
      }
      const teacherParam = studentParams.teacherUsername
        ? `?teacher=${encodeURIComponent(studentParams.teacherUsername)}`
        : '';

      (async () => {
        try {
          let resolvedPayload: any = null;
          let resolvedLookupKey = candidateLookupKeys[0];

          for (const key of candidateLookupKeys) {
            try {
              const res = await fetch(
                `/api/assignments/${encodeURIComponent(key)}${teacherParam}`,
                { cache: 'no-store' }
              );
              if (!res.ok) continue;
              const json = await res.json();
              if (json?.sessionClosed || json?.data?.isClosed) {
                resolvedPayload = json;
                resolvedLookupKey = key;
                break;
              }
              if (json?.success && hasExamContent(json?.data?.exam)) {
                resolvedPayload = json;
                resolvedLookupKey = key;
                break;
              }
            } catch {
              // try next key
            }
          }

          if (resolvedPayload?.sessionClosed || resolvedPayload?.data?.isClosed) {
            const cInfo = resolvedPayload.closedInfo || resolvedPayload.data || {};
            setActiveExam(null);
            setStudentEntryConfig(null);
            setClosedQrSessionNotice({
              examTitle: resolvedPayload?.data?.exam?.title || matchedExam?.title,
              examCode: cInfo.examCode || resolvedPayload?.data?.exam?.code || studentParams.code,
              teacherName:
                cInfo.closedByName ||
                resolvedPayload?.data?.config?.teacherName ||
                studentParams.teacherName ||
                cInfo.closedBy ||
                studentParams.teacherUsername,
              closedAt: cInfo.closedAt || undefined,
              reason:
                cInfo.reason ||
                'Giáo viên đã kết thúc bài thi sớm, khóa link QR và chốt danh sách Bảng Điểm cuối cùng.',
            });
            return;
          }

          if (resolvedPayload?.success && hasExamContent(resolvedPayload?.data?.exam)) {
            const rawServerExam: Exam = resolvedPayload.data.exam;
            const serverCfg = resolvedPayload.data.config || {};
            const isMatchingRequestedExam =
              resolvedLookupKey === 'active' ||
              (!studentParams.examId && !studentParams.code) ||
              (studentParams.examId &&
                String(rawServerExam.id).toLowerCase() ===
                  String(studentParams.examId).toLowerCase()) ||
              (studentParams.code &&
                String(rawServerExam.code).toLowerCase() ===
                  String(studentParams.code).toLowerCase()) ||
              (studentParams.customCode &&
                (String(rawServerExam.code).toLowerCase() ===
                  String(studentParams.customCode).toLowerCase() ||
                  String(rawServerExam.id).toLowerCase() ===
                    String(studentParams.customCode).toLowerCase()));

            if (isMatchingRequestedExam || !matchedExam) {
              const shouldShuffle =
                studentParams.shuffleQuestions !== undefined
                  ? studentParams.shuffleQuestions
                  : serverCfg.shuffleQuestions !== false;
              const shouldShuffleOptions =
                studentParams.shuffleOptions !== undefined
                  ? studentParams.shuffleOptions
                  : serverCfg.shuffleOptions !== false;
              const serverExam: Exam = prepareExamForStudent(
                rawServerExam,
                shouldShuffle,
                visitShuffleSeed,
                shouldShuffleOptions
              );
              const finalDuration =
                studentParams.durationMinutes ||
                Number(serverCfg.durationMinutes) ||
                serverExam.durationMinutes ||
                50;
              const finalNote =
                studentParams.teacherNote || serverCfg.teacherNote || undefined;
              const finalTeacherUser =
                studentParams.teacherUsername || serverCfg.teacherUsername || undefined;
              const finalTeacherName =
                studentParams.teacherName || serverCfg.teacherName || undefined;
              const finalClass =
                studentParams.className ||
                serverCfg.className ||
                studentProfile.studentClass ||
                '12A1';

              setSavedQrAssignments(
                saveStudentQrAssignment(rawServerExam, {
                  examId: rawServerExam.id,
                  examCode: rawServerExam.code,
                  className: finalClass,
                  durationMinutes: finalDuration,
                  shuffleQuestions: shouldShuffle,
                  shuffleOptions: shouldShuffleOptions,
                  showSolutionsAfterSubmit: true,
                  teacherNote: finalNote,
                  teacherUsername: finalTeacherUser,
                  teacherName: finalTeacherName,
                })
              );

              setActiveExamShuffleMeta({
                rawExam: rawServerExam,
                shuffleQuestions: shouldShuffle,
                shuffleOptions: shouldShuffleOptions,
              });
              setActiveExam(serverExam);
              setCustomExamDuration(finalDuration);
              setActiveTeacherNote(finalNote);
              if (finalTeacherUser || finalTeacherName) {
                setActiveAssignedTeacher({
                  username: finalTeacherUser,
                  fullName: finalTeacherName,
                });
              }
              setCurrentStudentInfo((prev) => ({
                name: prev?.name || studentProfile.name || '',
                studentClass: finalClass,
                studentId: prev?.studentId || studentProfile.studentId || '',
              }));
              return;
            }
          }

          if (!matchedExam) {
            // Kiểm tra kho đề QR đã lưu trên thiết bị học sinh trước khi dùng đề chuẩn mặc định
            const savedMatch = getSavedStudentQrAssignments().find((item) => {
              const eId = String(item.exam.id || '').toLowerCase();
              const eCode = String(item.exam.code || '').toLowerCase();
              return candidateLookupKeys.some((k) => {
                const kl = k.toLowerCase();
                return eId === kl || eCode === kl;
              });
            });
            const fallbackSource =
              savedMatch && hasExamContent(savedMatch.exam) ? savedMatch.exam : MOCK_EXAMS[0];
            const fallbackShouldShuffle = studentParams.shuffleQuestions !== false;
            const fallbackShuffleOptions = studentParams.shuffleOptions !== false;
            const fallbackExam = prepareExamForStudent(
              fallbackSource,
              fallbackShouldShuffle,
              visitShuffleSeed,
              fallbackShuffleOptions
            );
            setActiveExamShuffleMeta({
              rawExam: fallbackSource,
              shuffleQuestions: fallbackShouldShuffle,
              shuffleOptions: fallbackShuffleOptions,
            });
            setActiveExam(fallbackExam);
            setCustomExamDuration(
              studentParams.durationMinutes || fallbackSource.durationMinutes || 50
            );
            setActiveTeacherNote(studentParams.teacherNote);
          }
        } finally {
          setIsLoadingQrExam(false);
        }
      })();
    }
  }, []);

  // Start exam directly from home (Không giới hạn số lượt làm bài)
  const handleStartExam = (
    exam: Exam,
    studentInfo?: { name: string; studentClass: string; studentId?: string },
    duration?: number
  ) => {
    setActiveExam(exam);
    const effectiveInfo = studentInfo || studentProfile;
    setCurrentStudentInfo(effectiveInfo);
    setCustomExamDuration(duration);
    setUserAnswers(null);
    setExamResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Student confirmed name & class in StudentEntryModal (Không giới hạn số lượt làm bài)
  const handleStudentStart = (info: { name: string; studentClass: string; studentId?: string }) => {
    if (!studentEntryConfig) return;
    const targetExam = studentEntryConfig.exam;
    const duration = studentEntryConfig.durationMinutes;
    handleUpdateStudentProfile(info);
    setStudentEntryConfig(null);
    handleStartExam(targetExam, info, duration);
  };

  // Submit exam and evaluate
  const handleSubmitExam = (answers: UserExamAnswers) => {
    if (!activeExam) return;
    const evaluated = evaluateExam(activeExam, answers, 'user_custom');

    const studentInfo = answers.studentInfo || currentStudentInfo || studentProfile;
    evaluated.studentInfo = studentInfo;

    // Record question statistics with student identity for frequent mistakes analytics
    activeExam.partI.forEach((q) => {
      const selected = answers.partI[q.id];
      const isCorrect = selected === q.correctAnswer;
      recordStudentQuestionMistake(
        q.id,
        isCorrect,
        selected || 'Chưa chọn',
        studentInfo,
        activeExam.code,
        q.question,
        q.correctAnswer
      );
    });

    // Ghi nhận cả các ý trong Phần II (Đúng/Sai) học sinh làm sai
    activeExam.partII.forEach((tfQ) => {
      tfQ.statements.forEach((stmt) => {
        const userChoice = answers.partII[tfQ.id]?.[stmt.subId];
        const isCorrect = userChoice === stmt.isCorrect;
        recordStudentQuestionMistake(
          `${tfQ.id}_${stmt.subId}`,
          isCorrect,
          userChoice === null ? 'Chưa chọn' : userChoice ? 'Đúng' : 'Sai',
          studentInfo,
          activeExam.code,
          `Câu ${tfQ.number} ý ${stmt.subId}: ${stmt.text}`,
          stmt.isCorrect ? 'Đúng' : 'Sai'
        );
      });
    });
    try {
      const partIDetails = activeExam.partI.map((q) => {
        const selectedAnswer = answers.partI[q.id] ?? null;
        return {
          questionNumber: q.number,
          questionId: q.id,
          questionText: q.question,
          options: q.options,
          selectedAnswer,
          correctAnswer: q.correctAnswer,
          isCorrect: selectedAnswer === q.correctAnswer,
          explanation: q.explanation,
        };
      });

      const partIIDetails = activeExam.partII.map((tfQ) => ({
        questionNumber: tfQ.number,
        questionId: tfQ.id,
        scenarioTitle: tfQ.scenarioTitle,
        scenario: tfQ.scenario,
        earnedScore: evaluated.partIIQuestionsScore[tfQ.id]?.earnedScore ?? 0,
        statements: tfQ.statements.map((stmt) => {
          const userChoice = answers.partII[tfQ.id]?.[stmt.subId] ?? null;
          return {
            subId: stmt.subId,
            text: stmt.text,
            userChoice,
            correctChoice: stmt.isCorrect,
            isCorrect: userChoice === stmt.isCorrect,
            explanation: stmt.explanation,
          };
        }),
      }));

      const finalViolations = evaluated.violationCount ?? answers.violationCount ?? 0;
      const isTeacherEnded = Boolean(answers.autoSubmittedByTeacher);
      evaluated.autoSubmittedByTeacher = isTeacherEnded;

      const resolvedTeacherUsername =
        activeAssignedTeacher?.username ||
        currentUser?.username ||
        '';
      const resolvedTeacherName =
        activeAssignedTeacher?.fullName ||
        currentUser?.fullName ||
        activeAssignedTeacher?.username ||
        currentUser?.username ||
        '';

      const detectedMeta = detectSubmissionExamMeta({
        examId: activeExam.id,
        examCode: activeExam.code,
        examTitle: activeExam.title,
        examCategory: isRegularTestExam(activeExam) ? 'regular_test' : activeExam.category,
        examGrade: activeExam.grade,
        partITotalCount: activeExam.partI.length,
        partIITotalStatements: activeExam.partII.reduce((acc, q) => acc + q.statements.length, 0),
        studentClass: studentInfo?.studentClass,
      });

      const resolvedStudentName =
        studentInfo?.name?.trim() || currentUser?.fullName?.trim() || 'Học sinh';
      const resolvedStudentClass =
        studentInfo?.studentClass?.trim() ||
        currentUser?.className?.trim() ||
        (detectedMeta.examGrade ? `${detectedMeta.examGrade}A1` : '12A1');

      evaluated.studentInfo = {
        name: resolvedStudentName,
        studentClass: resolvedStudentClass,
        studentId: studentInfo?.studentId || '',
      };

      setScoreSyncState({
        status: 'syncing',
        message: 'Đang đồng bộ điểm số về Bảng Điểm theo thời gian thực...',
      });

      sendStudentScoreToAdmin(
        {
          studentName: resolvedStudentName,
          studentClass: resolvedStudentClass,
          studentId: studentInfo?.studentId || '',
          examId: activeExam.id,
          examTitle: activeExam.title,
          examCode: activeExam.code,
          examCategory: detectedMeta.examCategory,
          examGrade: detectedMeta.examGrade,
          totalScore: evaluated.totalScore,
          partIScore: evaluated.partIScore,
          partIIScore: evaluated.partIIScore,
          partICorrectCount: evaluated.partICorrectCount,
          partIICorrectCount: evaluated.partIICorrectStatementsCount,
          partITotalCount: activeExam.partI.length || detectedMeta.partITotalCount,
          partIITotalStatements:
            activeExam.partII.reduce((acc, q) => acc + q.statements.length, 0) ||
            detectedMeta.partIITotalStatements,
          timeSpentSeconds: evaluated.timeSpentSeconds,
          violationCount: finalViolations,
          isAutoCollected: finalViolations >= 5 || isTeacherEnded,
          autoSubmittedByTeacher: isTeacherEnded,
          teacherUsername: resolvedTeacherUsername,
          teacherName: resolvedTeacherName,
          submittedByUsername: currentUser?.username || undefined,
          examPaper: {
            partI: answers.partI,
            partII: answers.partII,
            partIDetails,
            partIIDetails,
          },
        },
        (nextState) => setScoreSyncState(nextState)
      )
        .then((savedRecord) => {
          setLastSubmittedRecord(savedRecord);
        })
        .catch((err) => {
          console.warn('Failed to send score to admin database', err);
        });
    } catch (err) {
      console.warn('Failed to send score to admin database', err);
      setScoreSyncState({
        status: 'error',
        message: 'Không thể gửi điểm lên máy chủ. Vui lòng thử đồng bộ lại.',
      });
    }

    setUserAnswers(answers);
    setExamResult(evaluated);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Retake current exam (re-shuffle with a fresh unique seed if assigned with auto-shuffle enabled)
  const handleRetakeExam = () => {
    if (activeExamShuffleMeta?.shuffleQuestions) {
      const reshuffled = prepareExamForStudent(
        activeExamShuffleMeta.rawExam,
        true,
        createUniqueShuffleSeed(activeExamShuffleMeta.rawExam.id),
        activeExamShuffleMeta.shuffleOptions
      );
      setActiveExam(reshuffled);
    }
    setUserAnswers(null);
    setExamResult(null);
    setScoreSyncState({ status: 'idle' });
    setLastSubmittedRecord(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Exit back to home
  const handleExitExam = () => {
    setActiveExam(null);
    setActiveExamShuffleMeta(null);
    setUserAnswers(null);
    setExamResult(null);
    setScoreSyncState({ status: 'idle' });
    setLastSubmittedRecord(null);
    setCurrentStudentInfo(undefined);
    setCustomExamDuration(undefined);
    setActiveTeacherNote(undefined);
    setActiveAssignedTeacher(undefined);
    setStudentEntryConfig(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentSubscription = currentUser
    ? getAccountSubscriptionStatus({
        role: currentUser.role,
        username: currentUser.username,
        startDate: currentUser.startDate,
        paymentAmount: currentUser.paymentAmount,
        nowMs,
      })
    : null;
  const canDownloadDocuments = currentSubscription ? currentSubscription.canDownloadDocuments : false;
  const canDownloadKhbd = currentSubscription ? currentSubscription.canDownloadKhbd : false;
  const canAssignExam = currentSubscription ? currentSubscription.canAssignExam : false;
  const isStudentMemberTier = Boolean(currentUser && currentSubscription?.isStudentMemberTier);
  const isFreeTrialTier = Boolean(currentUser && currentSubscription?.isFreeTrialTier);
  const isLoyalMember = Boolean(
    currentUser &&
      currentSubscription &&
      !currentSubscription.canDownloadDocuments &&
      !currentSubscription.isFreeTrialTier
  );

  // Generate random exam from bank - KHÔNG GIỚI HẠN SỐ LẦN TẠO & ĐỒNG BỘ MỌI THIẾT BỊ
  const handleGenerateRandomExam = () => {
    if (!currentUser) {
      handleOpenLoginWithReason('Vui lòng đăng nhập tài khoản để tạo đề thi ngẫu nhiên mới!');
      return;
    }
    if (currentSubscription?.isExpired || isLoyalMember) {
      openVipUpgradeModal('default');
      return;
    }

    const newExam = generateRandomExam();
    const existingCustom = examList.filter(
      (e) => !MOCK_EXAMS.some((m) => m.code === e.code) && e.code !== newExam.code
    );
    const nextCustomList = [newExam, ...existingCustom];

    setExamList([...MOCK_EXAMS, ...nextCustomList]);
    setExamCodeFilter(newExam.code);
    setCurrentTab('exams');
    setTnSubTab('reference');
    setRandomExamAlert(
      `Đã tạo thành công 1 mã đề ngẫu nhiên mới: Mã đề ${newExam.code}.`
    );

    fetch('/api/custom-exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exam: newExam }),
    })
      .then(() => {
        notifyLocalDomainChange('custom_exams_updated', { changedAt: Date.now() });
      })
      .catch(() => {});

    setActiveExam(newExam);
    setCustomExamDuration(newExam.durationMinutes || 50);
    setActiveTeacherNote(undefined);
    setStudentEntryConfig(null);
    setCurrentStudentInfo({
      name: studentProfile.name || '',
      studentClass: studentProfile.studentClass || '12A1',
      studentId: studentProfile.studentId || '',
    });
  };

  const handleOpenPrint = (exam: Exam) => {
    if (!currentUser) {
      handleOpenLoginWithReason('Vui lòng đăng nhập tài khoản để tải về hoặc in đề thi (.doc / PDF)!');
      return;
    }
    if (!canDownloadDocuments) {
      openVipUpgradeModal('default');
      return;
    }
    setPrintExamTarget(exam);
    setIsPrintModalOpen(true);
  };

  const handleAssignQrAttempt = (exam: Exam) => {
    if (!currentUser) {
      handleOpenLoginWithReason('Vui lòng đăng nhập tài khoản để tạo mã QR giao đề thi!');
      return;
    }
    if (!canAssignExam) {
      openVipUpgradeModal('default');
      return;
    }
    setAssignQrExam(exam);
  };

  const handleStartExamAttempt = (targetExam?: Exam, requireLogin = false) => {
    if (requireLogin && !currentUser) {
      handleOpenLoginWithReason(
        'Tính năng làm bài trong thẻ TN.THPT yêu cầu đăng nhập! Vui lòng đăng nhập tài khoản để vào phòng thi.'
      );
      return;
    }
    if (isLoyalMember) {
      openVipUpgradeModal('default');
      return;
    }
    const target = targetExam || (examCodeFilter !== 'all' ? examList.find((e) => e.code === examCodeFilter) : null) || examList[0];
    const targetGradeDefaultClass =
      target.grade === '10' ? '10A1' : target.grade === '11' ? '11A1' : '12A1';
    const rawSavedClass = (studentProfile.studentClass || currentUser?.className || '').trim();
    const resolvedStartClass =
      isRegularTestExam(target) && target.grade && (!rawSavedClass || rawSavedClass === 'Ôn THPT')
        ? targetGradeDefaultClass
        : rawSavedClass || targetGradeDefaultClass;

    setActiveExam(target);
    setActiveAssignedTeacher(undefined);
    setCustomExamDuration(target.durationMinutes || 50);
    setActiveTeacherNote(undefined);
    setStudentEntryConfig(null);
    setCurrentStudentInfo({
      name: studentProfile.name || currentUser?.fullName || '',
      studentClass: resolvedStartClass,
      studentId: studentProfile.studentId || '',
    });
    setUserAnswers(null);
    setExamResult(null);
    setScoreSyncState({ status: 'idle' });
    setLastSubmittedRecord(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentSelectedExam: Exam =
    (examCodeFilter !== 'all'
      ? examList.find((e) => e.code === examCodeFilter)
      : undefined) ||
    (examList.length > MOCK_EXAMS.length
      ? examList[examList.length - 1]
      : examList[0]);

  if (isLoadingQrExam && !activeExam && !closedQrSessionNotice) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-emerald-200 shadow-lg p-6 text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full border-4 border-emerald-200 border-t-emerald-700 animate-spin" />
          <h1 className="text-lg font-extrabold text-slate-900">
            Đang tải nội dung đề thi từ Mã QR...
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Hệ thống đang đồng bộ đầy đủ câu hỏi, hình ảnh và bảng biểu từ máy chủ. Vui lòng đợi trong giây lát.
          </p>
        </div>
      </div>
    );
  }

  if (closedQrSessionNotice) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-rose-50 to-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border-2 border-rose-200 shadow-xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold uppercase tracking-wider">
            Phiên thi đã kết thúc · Link QR đã khóa
          </div>
          <h1 className="text-xl font-extrabold text-rose-900">
            Link làm bài đã bị khóa bởi Giáo viên
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {closedQrSessionNotice.reason}
          </p>
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 text-left text-xs space-y-1.5">
            {closedQrSessionNotice.examTitle && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Đề thi:</span>
                <strong className="text-slate-900 text-right">{closedQrSessionNotice.examTitle}</strong>
              </div>
            )}
            {closedQrSessionNotice.examCode && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Mã đề:</span>
                <strong className="text-slate-900 font-mono">{closedQrSessionNotice.examCode}</strong>
              </div>
            )}
            {closedQrSessionNotice.teacherName && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Giáo viên phụ trách:</span>
                <strong className="text-slate-900">{closedQrSessionNotice.teacherName}</strong>
              </div>
            )}
            {closedQrSessionNotice.closedAt && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Thời điểm kết thúc:</span>
                <strong className="text-slate-900 tabular-nums">
                  {new Date(closedQrSessionNotice.closedAt).toLocaleString('vi-VN')}
                </strong>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setClosedQrSessionNotice(null);
              try {
                window.history.replaceState({}, '', '/');
              } catch {}
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Quay về trang chính
          </button>
        </div>
      </div>
    );
  }

  // If user is currently taking an exam
  if (activeExam && !examResult) {
    return (
      <>
        <RealtimeVisitorStatsCard
          currentUser={currentUser}
          studentProfile={studentProfile}
          currentTab={currentTab}
          isTakingExam={true}
          activeExamCode={activeExam.code}
          hiddenUI={true}
        />
        <ExamRunner
          key={activeExam.id}
          exam={activeExam}
          onSubmit={handleSubmitExam}
          onExit={handleExitExam}
          studentInfo={currentStudentInfo}
          onUpdateStudentInfo={(info) => {
            setCurrentStudentInfo(info);
            handleUpdateStudentProfile({
              name: info.name,
              studentClass: info.studentClass,
              studentId: info.studentId || '',
            });
          }}
          teacherNote={activeTeacherNote}
          assignedTeacherUsername={activeAssignedTeacher?.username}
          isShuffledForStudent={Boolean(activeExamShuffleMeta?.shuffleQuestions)}
          customDurationMinutes={customExamDuration}
          isPausedForEntry={Boolean(studentEntryConfig)}
          onAssignQr={
            currentUser && canAssignExam
              ? (e) => handleAssignQrAttempt(e)
              : undefined
          }
        />
        {assignQrExam && (
          <AssignExamQRModal
            isOpen={Boolean(assignQrExam)}
            onClose={() => setAssignQrExam(null)}
            exam={assignQrExam}
            availableExams={[
              ...examList,
              ...BUILTIN_PROVINCIAL_AND_OFFICIAL_EXAMS,
              ...uploadedExams,
            ]}
            currentUser={currentUser}
            onStartDirect={(exam, cfg) => {
              const sourceRaw =
                assignQrExam && assignQrExam.id === exam.id ? assignQrExam : exam;
              setSavedQrAssignments(
                saveStudentQrAssignment(sourceRaw, {
                  examId: sourceRaw.id,
                  examCode: sourceRaw.code,
                  className: cfg.className,
                  durationMinutes: cfg.durationMinutes,
                  shuffleQuestions: cfg.shuffleQuestions,
                  shuffleOptions: cfg.shuffleOptions,
                  teacherNote: cfg.teacherNote,
                  teacherUsername: cfg.teacherUsername || currentUser?.username,
                  teacherName: cfg.teacherName || currentUser?.fullName,
                })
              );
              setActiveExamShuffleMeta({
                rawExam: sourceRaw,
                shuffleQuestions: Boolean(cfg.shuffleQuestions),
                shuffleOptions: cfg.shuffleOptions !== false,
              });
              setActiveExam(exam);
              setCustomExamDuration(cfg.durationMinutes);
              setActiveTeacherNote(cfg.teacherNote);
              setActiveAssignedTeacher({
                username: cfg.teacherUsername || currentUser?.username,
                fullName: cfg.teacherName || currentUser?.fullName,
              });
              setStudentEntryConfig(null);
              setCurrentStudentInfo({
                name: studentProfile.name || '',
                studentClass: cfg.className || studentProfile.studentClass || '12A1',
                studentId: studentProfile.studentId || '',
              });
            }}
          />
        )}
        {studentEntryConfig && (
          <StudentEntryModal
            exam={studentEntryConfig.exam}
            initialName={studentProfile.name}
            classroom={studentEntryConfig.className || studentProfile.studentClass}
            initialStudentId={studentProfile.studentId}
            durationMinutes={studentEntryConfig.durationMinutes}
            teacherNote={studentEntryConfig.teacherNote}
            onStart={handleStudentStart}
            onCancel={() => {
              setStudentEntryConfig(null);
              if (!currentStudentInfo?.name) {
                handleExitExam();
              }
            }}
          />
        )}
      </>
    );
  }

  // If user has completed an exam and is reviewing results
  if (activeExam && examResult && userAnswers) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <Navbar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            handleExitExam();
            setCurrentTab(tab);
          }}
          onGenerateRandomExam={handleGenerateRandomExam}
          onStartExam={() => handleStartExamAttempt(undefined, true)}
          currentUser={currentUser}
          onUpdateUser={(updated) => setCurrentUser(updated)}
          isLoyalMember={isLoyalMember}
          onRequireVipUpgrade={() => openVipUpgradeModal('default')}
          onOpenLogin={() => setIsLoginModalOpen(true)}
          onLogout={handleLogout}
        />
        <main className="flex-1">
          {examResult.autoSubmittedByTeacher && (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
              <div className="bg-rose-600 text-white rounded-xl p-4 shadow-md border border-rose-500 flex items-start gap-3">
                <Lock className="w-5 h-5 shrink-0 mt-0.5 text-rose-100" />
                <div className="text-sm leading-relaxed">
                  <strong className="block font-extrabold">
                    Giáo viên đã kết thúc bài thi sớm
                  </strong>
                  <span>
                    Hệ thống đã dừng đồng hồ đếm ngược, tự động thu bài làm của bạn, khóa đường link QR và đồng bộ điểm vào Bảng Điểm cuối cùng của Giáo viên.
                  </span>
                </div>
              </div>
            </div>
          )}
          <ExamResultView
            exam={activeExam}
            answers={userAnswers}
            result={examResult}
            syncState={scoreSyncState}
            onRetrySync={
              lastSubmittedRecord
                ? () => {
                    void retrySyncSubmission(lastSubmittedRecord, (nextState) =>
                      setScoreSyncState(nextState)
                    );
                  }
                : undefined
            }
            onRetake={examResult.autoSubmittedByTeacher ? handleExitExam : handleRetakeExam}
            onBackToHome={handleExitExam}
            onPrint={() => handleOpenPrint(activeExam)}
            onViewAdmin={
              currentUser &&
              (!activeAssignedTeacher?.username ||
                activeAssignedTeacher.username.toLowerCase() ===
                  currentUser.username.toLowerCase())
                ? () => {
                    handleExitExam();
                    setCurrentTab('admin');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                : undefined
            }
          />
        </main>
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          Chương trình GDPT 2018 · Môn Công nghệ Nông nghiệp THPT · SGK Kết Nối Tri Thức Với Cuộc Sống
        </footer>

        <PrintExamModal
          isOpen={isPrintModalOpen}
          onClose={() => setIsPrintModalOpen(false)}
          exam={printExamTarget}
          studentProfile={studentProfile}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      {/* Navbar with Clean Navigation & Auth */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
        }}
        onGenerateRandomExam={handleGenerateRandomExam}
        onStartExam={() => handleStartExamAttempt(undefined, true)}
        currentUser={currentUser}
        onUpdateUser={(updated) => setCurrentUser(updated)}
        isLoyalMember={isLoyalMember}
        onRequireVipUpgrade={() => openVipUpgradeModal('default')}
        onOpenLogin={() => handleOpenLoginWithReason()}
        onLogout={handleLogout}
        onOpenSponsorQr={() => setIsSponsorQrModalOpen(true)}
      />

      {/* Guest Mode Banner: Clearly notifies that unauthenticated users can only view and not use interactive features */}
      {!currentUser && (
        <div className="bg-gradient-to-r from-amber-500/15 via-amber-400/20 to-amber-500/15 border-b border-amber-300 text-amber-950 px-4 py-2.5 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 text-center sm:text-left">
              <span className="p-1 rounded-md bg-amber-200 text-amber-900 shrink-0">
                <Lock className="w-4 h-4" />
              </span>
              <span>
                <strong>Đề thi không giới hạn số lượt làm bài:</strong> Học sinh có thể làm bài và thi lại thoải mái. Quý Thầy/Cô đăng nhập tài khoản để sử dụng các tính năng: <strong>giao đề trực tuyến</strong>, <strong>tạo đề ngẫu nhiên mới</strong> và <strong>tải tài liệu Word/PDF</strong>.
              </span>
            </div>
            <button
              onClick={() => handleOpenLoginWithReason('Vui lòng đăng nhập tài khoản để mở khóa tất cả các tính năng!')}
              className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all shadow-sm whitespace-nowrap active:scale-95 cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Đăng Nhập Ngay</span>
            </button>
          </div>
        </div>
      )}

      {/* Thông báo đếm ngược hạn sử dụng tài khoản khi còn <= 45 ngày (hoặc đã hết hạn) */}
      {currentUser && (() => {
        const sub = getAccountSubscriptionStatus({
          role: currentUser.role,
          username: currentUser.username,
          startDate: currentUser.startDate,
          paymentAmount: currentUser.paymentAmount,
          nowMs,
        });

        if (sub.isUnlimited) {
          return (
            <div className="bg-emerald-950/95 border-b border-emerald-800/80 text-emerald-100 px-4 py-1.5 sm:px-6 text-[11px] sm:text-xs">
              <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>
                      {sub.isAdmin ? 'Tài khoản Quản trị viên (Admin):' : 'Tài khoản Sử dụng vô hạn:'}{' '}
                      <strong className="text-white">{currentUser.fullName}</strong> (@{currentUser.username})
                    </span>
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 font-bold">
                  Hạn dùng: Sử dụng vô hạn (Vĩnh viễn)
                </span>
              </div>
            </div>
          );
        }

        if (sub.isCountdownWarning || sub.isExpired) {
          return (
            <div
              className={`border-b px-4 py-2.5 sm:px-6 ${
                sub.isExpired
                  ? 'bg-gradient-to-r from-rose-600 via-rose-700 to-rose-800 border-rose-900 text-white'
                  : 'bg-gradient-to-r from-amber-500/25 via-orange-400/25 to-amber-500/25 border-amber-400 text-amber-950'
              }`}
            >
              <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-2.5 text-xs sm:text-sm">
                <div className="flex items-center gap-2.5 text-center sm:text-left">
                  <span
                    className={`p-1.5 rounded-lg shrink-0 ${
                      sub.isExpired ? 'bg-white/20 text-white' : 'bg-amber-500 text-white shadow-2xs'
                    }`}
                  >
                    <BellRing className="w-4 h-4 animate-bounce" />
                  </span>
                  <div>
                    <strong>
                      {sub.isExpired
                        ? 'CẢNH BÁO TÀI KHOẢN ĐÃ HẾT HẠN SỬ DỤNG:'
                        : `THÔNG BÁO ĐẾM NGƯỢC HẠN DÙNG TÀI KHOẢN (CÒN ≤ 45 NGÀY):`}
                    </strong>{' '}
                    Tài khoản <strong>{currentUser.fullName}</strong> (@{currentUser.username}) · Thẻ tiền nộp:{' '}
                    <strong>{sub.paymentLabel}</strong> ({sub.validityDays} ngày) · Ngày bắt đầu:{' '}
                    <strong>{sub.startDateVN}</strong> · Ngày hết hạn: <strong>{sub.expiresAtVN}</strong>.
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div
                    className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold flex items-center gap-1.5 shadow-2xs ${
                      sub.isExpired
                        ? 'bg-rose-950/80 text-rose-100 border border-rose-400'
                        : 'bg-amber-950 text-amber-200 border border-amber-700'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    {sub.isExpired ? (
                      <span>Đã hết hạn (0 ngày)</span>
                    ) : (
                      <span>
                        Còn {sub.countdownParts.days} ngày {String(sub.countdownParts.hours).padStart(2, '0')} giờ{' '}
                        {String(sub.countdownParts.minutes).padStart(2, '0')} phút{' '}
                        {String(sub.countdownParts.seconds).padStart(2, '0')} giây
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        return (
          <div className="bg-emerald-950/95 border-b border-emerald-800/80 text-emerald-100 px-3 sm:px-6 py-2 text-[11px] sm:text-xs">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <CreditCard className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>Thẻ tiền nộp: <strong className="text-white">{sub.paymentLabel}</strong> ({sub.validityDays} ngày)</span>
                </span>
                <span className="hidden sm:inline text-emerald-700" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Bắt đầu: <strong className="text-white font-mono">{sub.startDateVN}</strong></span>
                </span>
                <span className="hidden sm:inline text-emerald-700" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Hết hạn: <strong className="text-amber-300 font-mono">{sub.expiresAtVN}</strong></span>
                </span>
                {sub.isFreeTrialTier && (
                  <span
                    className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-lg leading-snug ${
                      sub.freeTrialDownloadsRemaining > 0
                        ? 'bg-purple-500/20 text-purple-200 border border-purple-400/40'
                        : 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                    }`}
                  >
                    🎁 Trải nghiệm (free · 7 ngày) · {sub.freeTrialDownloadsUsed}/{sub.maxFreeTrialDownloads} lượt tải (Còn {sub.freeTrialDownloadsRemaining}) · Không tải KHBD · QR không giới hạn
                  </span>
                )}
                {sub.isStudentMemberTier && (
                  <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-lg bg-sky-500/20 text-sky-200 border border-sky-400/40 leading-snug">
                    🎓 Học sinh VIP (100.000đ · 365 ngày) · Không giao bài cho thành viên khác
                  </span>
                )}
                {!sub.isStudentMemberTier && !sub.isFreeTrialTier && sub.paymentAmount <= 50000 && (
                  <span
                    className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-lg leading-snug ${
                      sub.canDownloadDocuments
                        ? 'bg-emerald-800/80 text-emerald-200 border border-emerald-600'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    }`}
                  >
                    {sub.canDownloadDocuments
                      ? `Đầy đủ tính năng 15 ngày đầu (Còn ${sub.fullAccessRemainingDays} ngày)`
                      : 'Từ ngày thứ 16: Khóa Kho đề & Không được tải tài liệu'}
                  </span>
                )}
              </div>
              <span className="self-start sm:self-auto px-2.5 py-0.5 rounded-lg bg-emerald-800/90 border border-emerald-600 text-emerald-200 font-mono font-bold whitespace-nowrap shrink-0">
                Còn {sub.remainingDays} ngày
              </span>
            </div>
          </div>
        );
      })()}

      {/* Main Tab Views */}
      <main className="flex-1">
        {currentTab === 'home' && (
          <div className="space-y-10 pb-16">
            {/* Hero & Website Cover Section */}
            <section className="bg-gradient-to-b from-[#145f33] via-emerald-900 to-emerald-950 text-white py-5 sm:py-7 lg:py-8 px-3 sm:px-6 lg:px-8 border-b border-emerald-800">
              <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
                  {/* Block A: Trang bìa chính + Tiêu đề tóm tắt (PC: 8/12 bên trái · Mobile: toàn chiều rộng trên cùng) */}
                  <div className="lg:col-span-8 lg:row-start-1 flex flex-col justify-between gap-4">
                    <div className="relative w-full overflow-hidden rounded-xl sm:rounded-2xl bg-[#166d38] ring-1 ring-emerald-300/30 shadow-xl">
                      <img
                        src="/assets/aistudio/Gemini_Generated_Image_5w8nka5w8nka5w8n_bd78dffd.png"
                        alt="Học liệu Công nghệ Nông nghiệp THPT - Hệ thống ôn tập và luyện đề chuẩn chương trình GDPT 2018"
                        width={2816}
                        height={1472}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="block w-full h-auto aspect-[2816/1472] object-contain"
                      />
                    </div>
                    
                    {/* Zalo contact banner notice */}
                    <div className="px-3 py-2 bg-emerald-800/90 border border-emerald-600/60 rounded-xl flex items-center justify-between text-xs sm:text-sm font-bold text-emerald-100 shadow-sm">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                        <span>TẠO TÀI KHOẢN LIÊN HỆ: 0358016013</span>
                      </div>
                      <a
                        href="https://zalo.me/0358016013"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-extrabold transition-colors shadow-2xs"
                      >
                        Liên hệ Zalo
                      </a>
                    </div>

                    <div className="space-y-1.5 px-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-semibold text-emerald-300">
                        <span>Chương trình GDPT 2018</span>
                        <span aria-hidden="true">·</span>
                        <span>SGK Kết nối tri thức</span>
                        <span aria-hidden="true">·</span>
                        <span>Lớp 10 · 11 · 12 &amp; Tốt nghiệp THPT</span>
                      </div>
                      <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance]">
                        HỌC LIỆU CÔNG NGHỆ NÔNG NGHIỆP THPT
                      </h1>
                      <p className="text-xs sm:text-sm md:text-base font-medium text-emerald-100 leading-relaxed">
                        Hệ Thống Ôn Tập &amp; Luyện Đề Chuẩn Chương Trình GDPT 2018
                      </p>
                    </div>
                  </div>

                  {/* Block B: Thanh công cụ thao tác nhanh cân đối trên PC & Mobile */}
                  <div className="lg:col-span-12 lg:row-start-2 pt-4 border-t border-emerald-700/60 space-y-2.5">
                    {/* Hàng thao tác chính: 3 cột đều nhau trên Desktop, xếp dọc gọn trên Mobile */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        onClick={() => handleAssignQrAttempt(currentSelectedExam)}
                        className={`w-full min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold active:scale-[0.98] transition-all rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer text-center ${
                          isLoyalMember || isStudentMemberTier
                            ? 'text-amber-950 bg-amber-200 hover:bg-amber-300 border border-amber-400'
                            : 'text-white bg-emerald-600 hover:bg-emerald-500'
                        }`}
                        title={
                          isStudentMemberTier
                            ? 'Gói Học sinh VIP (100.000đ · hạn dùng 365 ngày) không được giao bài cho thành viên khác'
                            : isLoyalMember
                            ? 'Gói Giáo viên (50.000đ) đầy đủ tính năng 15 ngày đầu; từ ngày thứ 16 khóa Kho đề và không được tải tài liệu (Cần nâng cấp Giáo viên VIP)'
                            : 'Tạo mã QR đồng bộ nội dung đề thi trực tuyến cho học sinh quét làm bài'
                        }
                      >
                        {isLoyalMember || isStudentMemberTier ? <Lock className="w-4 h-4 text-amber-800 shrink-0" /> : <QrCode className="w-4 h-4 shrink-0" />}
                        <span className="truncate">Giao Đề Qua Mã QR Cho Học Sinh</span>
                      </button>

                      <button
                        onClick={handleGenerateRandomExam}
                        className={`w-full min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold active:scale-[0.98] transition-all rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer text-center ${
                          isLoyalMember
                            ? 'text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300'
                            : 'text-emerald-950 bg-white hover:bg-emerald-50'
                        }`}
                        title={
                          isLoyalMember
                            ? 'Gói Giáo viên (50.000đ) đầy đủ tính năng 15 ngày đầu; từ ngày thứ 16 khóa Kho đề và không được tải tài liệu (Cần nâng cấp Giáo viên VIP)'
                            : 'Tạo 1 mã đề thi ngẫu nhiên mới chuẩn ma trận Bộ GD&ĐT'
                        }
                      >
                        {isLoyalMember ? (
                          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                        ) : (
                          <PlusCircle className="w-4 h-4 text-emerald-800 shrink-0" />
                        )}
                        <span className="truncate">Tạo 1 Đề Thi Ngẫu Nhiên Mới</span>
                      </button>

                      <button
                        onClick={() => {
                          setCurrentTab('exams');
                          setTnSubTab('reference');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                          window.setTimeout(() => setReferenceUploadTrigger((c) => c + 1), 60);
                        }}
                        className="w-full min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-950 bg-teal-300 hover:bg-teal-200 active:scale-[0.98] transition-all rounded-xl shadow-sm flex items-center justify-center gap-2 cursor-pointer text-center"
                        title="Giáo viên đăng tài liệu / đề tham khảo (.doc, .pdf, .txt) lên thẻ TN.THPT"
                      >
                        <UploadCloud className="w-4 h-4 text-slate-900 shrink-0" />
                        <span className="truncate">Đăng Tài Liệu Đề Tham Khảo</span>
                      </button>
                    </div>

                    {/* Hàng truy cập nhanh: Lưới đối xứng 2 cột trên Mobile · 3 cột trên Tablet · 5 cột trên Desktop */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                      <button
                        onClick={() => {
                          setCurrentTab('exams');
                          setTnSubTab('provincial');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-bold text-slate-950 bg-indigo-300 hover:bg-indigo-200 rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <Building2 className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                        <span className="truncate">Đề Thi Thử Các Tỉnh</span>
                      </button>

                      <button
                        onClick={() => {
                          setCurrentTab('exams');
                          setTnSubTab('official');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-bold text-slate-950 bg-amber-300 hover:bg-amber-200 rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <Award className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                        <span className="truncate">Đề Chính Thức Các Năm</span>
                      </button>

                      <button
                        onClick={() => handleOpenPrint(currentSelectedExam)}
                        className="min-h-[42px] px-3 py-2 text-xs font-semibold text-emerald-100 bg-emerald-800/80 hover:bg-emerald-800 border border-emerald-700/80 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                        title="Tải đề thi về máy tính dưới dạng file Word (.doc) hoặc In/Lưu PDF"
                      >
                        <Download className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span className="truncate">Tải Đề (.doc / PDF)</span>
                      </button>

                      <button
                        onClick={() => setCurrentTab('mistakes')}
                        className="min-h-[42px] px-3 py-2 text-xs font-semibold text-rose-100 bg-rose-950/75 hover:bg-rose-900 border border-rose-800/80 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="truncate">Câu Hay Sai (Bẫy Đề)</span>
                      </button>

                      <button
                        onClick={() => setCurrentTab('admin')}
                        className="min-h-[42px] px-3 py-2 text-xs font-semibold text-emerald-100 bg-emerald-800/80 hover:bg-emerald-800 border border-emerald-700/80 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span className="truncate">Bảng Điểm</span>
                      </button>

                      <button
                        onClick={() => {
                          setCurrentTab('grade10');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-bold text-emerald-950 bg-emerald-300 hover:bg-emerald-200 rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-900 shrink-0" />
                        <span className="truncate">Lớp 10 (Trồng Trọt)</span>
                      </button>

                      <button
                        onClick={() => {
                          setCurrentTab('grade11');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-bold text-amber-950 bg-amber-200 hover:bg-amber-100 rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-amber-900 shrink-0" />
                        <span className="truncate">Lớp 11 (Chăn Nuôi)</span>
                      </button>

                      <button
                        onClick={() => {
                          setCurrentTab('grade12');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-bold text-teal-950 bg-teal-200 hover:bg-teal-100 rounded-lg shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-teal-900 shrink-0" />
                        <span className="truncate">Lớp 12 (Lâm &amp; Thủy Sản)</span>
                      </button>

                      <button
                        onClick={() => {
                          setCurrentTab('exams');
                          setTnSubTab('matrix');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={`min-h-[42px] px-3 py-2 text-xs font-semibold text-white bg-emerald-800/80 hover:bg-emerald-800 border border-emerald-700/80 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-center ${
                          currentUser?.role === 'admin' ? '' : 'col-span-2 sm:col-span-1 lg:col-span-2'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Xem Ma Trận &amp; Thang Điểm</span>
                      </button>

                      {currentUser?.role === 'admin' && (
                        <button
                          onClick={() => setCurrentTab('users')}
                          className="min-h-[42px] px-3 py-2 text-xs font-bold text-emerald-950 bg-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs text-center"
                          title="Quản lý danh sách tài khoản học sinh, giáo viên và quản trị viên"
                        >
                          <Users className="w-3.5 h-3.5 text-emerald-900 shrink-0" />
                          <span className="truncate">Quản Lý Người Dùng</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Block C: Góc trên bên phải giao diện chính */}
                  <div className="lg:col-span-4 lg:col-start-9 lg:row-start-1 flex flex-col justify-between gap-3">
                    <div
                      onClick={() => setIsSponsorQrModalOpen(true)}
                      className="bg-emerald-950/75 hover:bg-emerald-950/90 backdrop-blur-xs p-3.5 sm:p-4 rounded-2xl border border-amber-400/60 shadow-md flex flex-col gap-2.5 cursor-pointer transition-all group"
                      title="Bấm để mở mã QR Nhà tài trợ thiên thần"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="inline-flex items-center gap-1 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                            <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                            <span>Mã QR Tài Trợ</span>
                          </div>
                          <p className="text-[11px] sm:text-xs font-semibold text-emerald-50 leading-snug">
                            Quét cú QR nhẹ nhàng, bạn chính thức là &quot;NHÀ TÀI TRỢ THIÊN THẦN&quot; giúp dự án sinh tồn &amp; phát triển
                          </p>
                        </div>

                        <div className="shrink-0 flex flex-col items-center gap-1">
                          <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] bg-white rounded-xl p-1 border-2 border-amber-300 shadow-sm overflow-hidden flex items-center justify-center group-hover:scale-105 transition-transform">
                            <img
                              src="/assets/aistudio/df666ece8b190b475208_a4469d11.jpg"
                              alt='Quét cú QR nhẹ nhàng, bạn chính thức là "NHÀ TÀI TRỢ THIÊN THẦN" giúp dự án sinh tồn & phát triển'
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-center scale-125"
                            />
                          </div>
                          <span className="text-[10px] font-bold text-amber-300 group-hover:underline">
                            Phóng to QR
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-emerald-800/80 space-y-1.5 text-[11px]">
                        <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-cyan-200">💎 Giáo viên VIP</span>
                            <span className="font-mono font-extrabold text-white tabular-nums">200.000đ · 365 ngày</span>
                          </div>
                          <p className="text-[10px] text-cyan-100/90 mt-0.5">Mở khóa toàn bộ tính năng &amp; kho tài liệu</p>
                        </div>
                        <div className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sky-200">🎓 Học sinh VIP</span>
                            <span className="font-mono font-extrabold text-white tabular-nums">100.000đ · 365 ngày</span>
                          </div>
                          <p className="text-[10px] text-sky-100/90 mt-0.5">Ôn luyện &amp; tải đề (không giao bài cho người khác)</p>
                        </div>
                        <div className="px-2.5 py-1.5 rounded-lg bg-purple-500/15 border border-purple-400/30 text-purple-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-purple-200">🎁 Trải nghiệm (Free)</span>
                            <span className="font-mono font-extrabold text-white tabular-nums">7 ngày</span>
                          </div>
                          <p className="text-[10px] text-purple-100/90 mt-0.5">3 lượt tải tài liệu · Không tải KHBD · QR không giới hạn</p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-emerald-800/50 backdrop-blur-xs p-4 rounded-2xl border border-emerald-700/60 space-y-2 text-xs flex-1 flex flex-col justify-center">
                      <span className="font-bold uppercase tracking-wider text-emerald-200 block text-[11px]">
                        Cấu Trúc Đề Thi Chuẩn
                      </span>
                      <div className="space-y-1.5 divide-y divide-emerald-700/60">
                        <div className="pt-1 flex justify-between items-center gap-2">
                          <span className="text-emerald-100">Thời gian làm bài:</span>
                          <strong className="text-white font-mono tabular-nums text-xs sm:text-sm">50 phút</strong>
                        </div>
                        <div className="pt-1.5 flex justify-between items-center gap-2">
                          <span className="text-emerald-100">Phần I (Trắc nghiệm):</span>
                          <strong className="text-white tabular-nums">24 câu (6,0 điểm)</strong>
                        </div>
                        <div className="pt-1.5 flex justify-between items-center gap-2">
                          <span className="text-emerald-100">Phần II (Đúng / Sai):</span>
                          <strong className="text-white tabular-nums">4 câu (4,0 điểm)</strong>
                        </div>
                        <div className="pt-1.5 flex justify-between items-center gap-2">
                          <span className="text-emerald-100">Số lượt làm bài:</span>
                          <strong className="text-amber-300 font-bold">Không giới hạn</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Navigation Cards for Lớp 10 · Lớp 11 · Lớp 12 · TN.THPT */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('grade10');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white hover:bg-emerald-50/70 rounded-xl border border-slate-200 hover:border-emerald-300 p-4 shadow-2xs transition-all text-left flex items-start gap-3 cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 font-extrabold text-sm group-hover:bg-emerald-700 group-hover:text-white transition-colors">
                    10
                  </div>
                  <div>
                    <strong className="text-slate-900 block text-sm group-hover:text-emerald-800">
                      Lớp 10 · Trồng Trọt
                    </strong>
                    <span className="text-slate-500">8 chương ôn tập &amp; 40 đề luyện tập</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('grade11');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white hover:bg-amber-50/70 rounded-xl border border-slate-200 hover:border-amber-300 p-4 shadow-2xs transition-all text-left flex items-start gap-3 cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 font-extrabold text-sm group-hover:bg-amber-600 group-hover:text-white transition-colors">
                    11
                  </div>
                  <div>
                    <strong className="text-slate-900 block text-sm group-hover:text-amber-800">
                      Lớp 11 · Chăn Nuôi
                    </strong>
                    <span className="text-slate-500">6 chương ôn tập &amp; 30 đề luyện tập</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('grade12');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white hover:bg-teal-50/70 rounded-xl border border-slate-200 hover:border-teal-300 p-4 shadow-2xs transition-all text-left flex items-start gap-3 cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-800 flex items-center justify-center shrink-0 font-extrabold text-sm group-hover:bg-teal-700 group-hover:text-white transition-colors">
                    12
                  </div>
                  <div>
                    <strong className="text-slate-900 block text-sm group-hover:text-teal-800">
                      Lớp 12 · Lâm Nghiệp &amp; Thủy Sản
                    </strong>
                    <span className="text-slate-500">10 chương ôn tập &amp; 40 đề chuẩn 0716</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentTab('exams');
                    setTnSubTab('reference');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white hover:bg-sky-50/70 rounded-xl border border-slate-200 hover:border-sky-300 p-4 shadow-2xs transition-all text-left flex items-start gap-3 cursor-pointer group"
                >
                  <div className="w-9 h-9 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center shrink-0 font-extrabold group-hover:bg-sky-700 group-hover:text-white transition-colors">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <strong className="text-slate-900 block text-sm group-hover:text-sky-800">
                      Ôn Thi TN.THPT
                    </strong>
                    <span className="text-slate-500">Đề Tham Khảo · Thi Thử · Chính Thức · Ma Trận</span>
                  </div>
                </button>
              </div>
            </div>

            {/* Thẻ Chọn / Nhập Tên Học Sinh và Lớp */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <StudentProfileCard
                profile={studentProfile}
                onUpdateProfile={handleUpdateStudentProfile}
              />
            </div>

            {/* Danh sách Đề Thi Đã Nhận Qua Mã QR */}
            {savedQrAssignments.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 rounded-2xl p-5 sm:p-6 border-2 border-amber-400/80 shadow-lg text-white space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-700/80 pb-3.5">
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-amber-400 text-slate-950 shrink-0 shadow-xs">
                        <QrCode className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base sm:text-lg font-extrabold text-white">
                            Đề Thi Đã Giao Qua Mã QR (Giao 1 Lần · Làm Bài Không Giới Hạn Mọi Lúc)
                          </h2>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 border border-amber-300 text-amber-200">
                            ∞ Làm bài 24/7 không giới hạn số lượt
                          </span>
                        </div>
                        <p className="text-xs text-emerald-100 mt-0.5">
                          Giáo viên chỉ cần giao đề qua mã QR 1 lần duy nhất — Đề thi đã được lưu cố định để học sinh có thể vào làm bài và ôn luyện lại không giới hạn vào bất cứ thời gian nào.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {savedQrAssignments.map((item) => (
                      <div
                        key={`home_saved_qr_${item.exam.id}_${item.exam.code}`}
                        className="bg-white text-slate-900 rounded-xl p-4 border border-emerald-200 shadow-sm flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono text-xs font-extrabold border border-emerald-300">
                              Mã đề {item.exam.code}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold">
                              ∞ Không giới hạn thời gian &amp; số lượt
                            </span>
                          </div>
                          <h3 className="text-sm font-extrabold text-slate-900 line-clamp-2">
                            {item.exam.title}
                          </h3>
                          <div className="text-xs text-slate-600 space-y-1">
                            <div className="flex items-center justify-between">
                              <span>Thời gian làm bài:</span>
                              <strong className="text-slate-900">{item.config.durationMinutes || 50} phút</strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>Lớp nhận đề:</span>
                              <strong className="text-emerald-800">{item.config.className || 'Ôn THPT'}</strong>
                            </div>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const shouldShuffle = item.config.shuffleQuestions !== false;
                              const shouldShuffleOpt = item.config.shuffleOptions !== false;
                              const prepared = prepareExamForStudent(
                                item.exam,
                                shouldShuffle,
                                createUniqueShuffleSeed(item.exam.id),
                                shouldShuffleOpt
                              );
                              setActiveExamShuffleMeta({
                                rawExam: item.exam,
                                shuffleQuestions: shouldShuffle,
                                shuffleOptions: shouldShuffleOpt,
                              });
                              setActiveExam(prepared);
                              setCustomExamDuration(item.config.durationMinutes || item.exam.durationMinutes || 50);
                              setActiveTeacherNote(item.config.teacherNote);
                              setActiveAssignedTeacher({
                                username: item.config.teacherUsername,
                                fullName: item.config.teacherName,
                              });
                              setStudentEntryConfig(null);
                              setCurrentStudentInfo({
                                name: studentProfile.name || '',
                                studentClass: item.config.className || studentProfile.studentClass || '12A1',
                                studentId: studentProfile.studentId || '',
                              });
                              setUserAnswers(null);
                              setExamResult(null);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="flex-1 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer active:scale-95"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>Vào Làm Bài Ngay</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSavedQrAssignments(removeStudentQrAssignment(item.exam.id));
                            }}
                            className="p-2 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Gỡ đề này khỏi danh sách đã lưu trên thiết bị"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}
          </div>
        )}

        {currentTab === 'exams' && (
          <div className="pb-16">
            {/* Thanh phân mục trong thẻ TN.THPT: Đề Tham Khảo · Đề Thi Thử · Đề Chính Thức · Ma Trận Đề */}
            <div className="bg-white border-b border-slate-200 shadow-2xs">
              <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-950 uppercase tracking-wide shrink-0">
                  <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center border border-emerald-200">
                    <GraduationCap className="w-4 h-4" />
                  </span>
                  <span>Ôn Thi TN.THPT</span>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar w-full md:w-auto pb-0.5 md:pb-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (isLoyalMember) {
                        openVipUpgradeModal('default');
                        return;
                      }
                      setTnSubTab('reference');
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer border ${
                      tnSubTab === 'reference'
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200'
                    }`}
                  >
                    {isLoyalMember ? (
                      <Lock className={`w-3.5 h-3.5 shrink-0 ${tnSubTab === 'reference' ? 'text-amber-300' : 'text-amber-600'}`} />
                    ) : (
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>Đề Tham Khảo</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold ${
                        tnSubTab === 'reference'
                          ? 'bg-emerald-800 text-emerald-100'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {examList.length + uploadedExams.filter((e) => e.category === 'reference_exam').length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTnSubTab('provincial')}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer border ${
                      tnSubTab === 'provincial'
                        ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                        : 'bg-slate-50 text-teal-900 border-slate-200 hover:bg-teal-50 hover:text-teal-800 hover:border-teal-200'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Đề Thi Thử</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold ${
                        tnSubTab === 'provincial'
                          ? 'bg-teal-800 text-teal-100'
                          : 'bg-teal-100 text-teal-800'
                      }`}
                    >
                      {
                        [...BUILTIN_PROVINCIAL_AND_OFFICIAL_EXAMS, ...uploadedExams].filter(
                          (e) => e.category === 'provincial_mock'
                        ).length
                      }
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTnSubTab('official')}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer border ${
                      tnSubTab === 'official'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-slate-50 text-amber-950 border-slate-200 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>Đề Chính Thức</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold ${
                        tnSubTab === 'official'
                          ? 'bg-amber-700 text-amber-50'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {
                        [...BUILTIN_PROVINCIAL_AND_OFFICIAL_EXAMS, ...uploadedExams].filter(
                          (e) => e.category === 'official_past_year'
                        ).length
                      }
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTnSubTab('matrix')}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer border ${
                      tnSubTab === 'matrix'
                        ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                        : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100 hover:text-slate-950 hover:border-slate-300'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>Ma Trận Đề</span>
                  </button>
                </div>
              </div>
            </div>

            {!currentUser && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
                <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="p-2 rounded-xl bg-amber-200 text-amber-900 shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="text-xs sm:text-sm text-amber-950">
                      <p className="font-extrabold">
                        Tính năng làm bài trong thẻ TN.THPT đang bị khóa khi chưa đăng nhập
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Bạn vẫn có thể xem danh sách đề và Ma Trận Đề. Vui lòng <strong>đăng nhập tài khoản</strong> để mở khóa nút <strong>Làm Bài</strong> tại các mục Đề Tham Khảo, Đề Thi Thử và Đề Chính Thức.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenLoginWithReason(
                        'Tính năng làm bài trong thẻ TN.THPT yêu cầu đăng nhập! Vui lòng đăng nhập tài khoản để vào phòng thi.'
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer shadow-xs active:scale-95 transition-all"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Đăng Nhập Để Làm Bài</span>
                  </button>
                </div>
              </div>
            )}

            {tnSubTab === 'matrix' && (
              <MatrixGuideModal
                isOpen={true}
                inline={true}
                onClose={() => setTnSubTab('reference')}
              />
            )}

            {tnSubTab === 'provincial' && (
              <ProvincialAndOfficialExamsView
                key="provincial_exams"
                fixedCategory="provincial_mock"
                currentUser={currentUser}
                uploadedExams={uploadedExams}
                onUploadExamSuccess={handleUploadExamSuccess}
                onDeleteUploadedExam={handleDeleteUploadedExam}
                onRefreshUploadedExams={() => fetchAuthorizedUploadedExams(true)}
                lastSyncedAt={lastUploadedExamsSyncAt}
                onStartExam={(exam) => handleStartExamAttempt(exam, true)}
                onAssignQr={(exam) => handleAssignQrAttempt(exam)}
                onPrintExam={(exam) => handleOpenPrint(exam)}
                canDownloadDocuments={canDownloadDocuments}
                onRequireVipUpgrade={() => openVipUpgradeModal('default')}
                onRequireLogin={handleOpenLoginWithReason}
                requireLoginForStartExam={true}
              />
            )}

            {tnSubTab === 'official' && (
              <ProvincialAndOfficialExamsView
                key="official_exams"
                fixedCategory="official_past_year"
                currentUser={currentUser}
                uploadedExams={uploadedExams}
                onUploadExamSuccess={handleUploadExamSuccess}
                onDeleteUploadedExam={handleDeleteUploadedExam}
                onRefreshUploadedExams={() => fetchAuthorizedUploadedExams(true)}
                lastSyncedAt={lastUploadedExamsSyncAt}
                onStartExam={(exam) => handleStartExamAttempt(exam, true)}
                onAssignQr={(exam) => handleAssignQrAttempt(exam)}
                onPrintExam={(exam) => handleOpenPrint(exam)}
                canDownloadDocuments={canDownloadDocuments}
                onRequireVipUpgrade={() => openVipUpgradeModal('default')}
                onRequireLogin={handleOpenLoginWithReason}
                requireLoginForStartExam={true}
              />
            )}

            {tnSubTab === 'reference' && (
              <div className="space-y-8 pt-6">
                {/* Compact Action Strip inside TN.THPT -> Đề Tham Khảo */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 rounded-2xl p-4 sm:p-5 text-white shadow-sm border border-emerald-700/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h2 className="text-base sm:text-lg font-extrabold text-white">
                        Kho Đề Tham Khảo TN.THPT (24 Mã Đề Chuẩn &amp; Đề Giáo Viên Chia Sẻ)
                      </h2>
                      <p className="text-xs text-emerald-100">
                        Chuẩn cấu trúc Bộ GD&amp;ĐT (50 phút · 24 câu Phần I + 4 câu Đúng/Sai Phần II). Hỗ trợ thi trực tuyến, giao QR và tải Word/PDF.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAssignQrAttempt(currentSelectedExam)}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5 shrink-0" />
                        <span>Giao Đề QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReferenceUploadTrigger((c) => c + 1)}
                        className="px-3.5 py-2 text-xs font-bold text-slate-950 bg-teal-300 hover:bg-teal-200 rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <UploadCloud className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                        <span>Đăng Tài Liệu Đề Tham Khảo</span>
                      </button>
                    </div>
                  </div>
                </div>
            {/* (Trang Chủ đã tách thành thẻ riêng bên trên; ở đây giữ nguyên StudentProfileCard & kho đề tham khảo) */}

            {/* Thẻ Chọn / Nhập Tên Học Sinh và Lớp */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <StudentProfileCard
                profile={studentProfile}
                onUpdateProfile={handleUpdateStudentProfile}
              />
            </div>

            {/* Danh sách Đề Thi Đã Nhận Qua Mã QR (Giao bài 1 lần — Học sinh làm bài không giới hạn bất cứ thời gian nào) */}
            {savedQrAssignments.length > 0 && (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 rounded-2xl p-5 sm:p-6 border-2 border-amber-400/80 shadow-lg text-white space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-700/80 pb-3.5">
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-amber-400 text-slate-950 shrink-0 shadow-xs">
                        <QrCode className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base sm:text-lg font-extrabold text-white">
                            Đề Thi Đã Giao Qua Mã QR (Giao 1 Lần · Làm Bài Không Giới Hạn Mọi Lúc)
                          </h2>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 border border-amber-300 text-amber-200">
                            ∞ Làm bài 24/7 không giới hạn số lượt
                          </span>
                        </div>
                        <p className="text-xs text-emerald-100 mt-0.5">
                          Giáo viên chỉ cần giao đề qua mã QR 1 lần duy nhất — Đề thi đã được lưu cố định để học sinh có thể vào làm bài và ôn luyện lại không giới hạn vào bất cứ thời gian nào.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {savedQrAssignments.map((item) => (
                      <div
                        key={`saved_qr_${item.exam.id}_${item.exam.code}`}
                        className="bg-white text-slate-900 rounded-xl p-4 border border-emerald-200 shadow-sm flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono text-xs font-extrabold border border-emerald-300">
                              Mã đề {item.exam.code}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold">
                              ∞ Không giới hạn thời gian &amp; số lượt
                            </span>
                          </div>

                          <h3 className="text-sm font-extrabold text-slate-900 line-clamp-2">
                            {item.exam.title}
                          </h3>

                          <div className="text-xs text-slate-600 space-y-1">
                            <div className="flex items-center justify-between">
                              <span>Thời gian làm bài:</span>
                              <strong className="text-slate-900">{item.config.durationMinutes || 50} phút</strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>Lớp nhận đề:</span>
                              <strong className="text-emerald-800">{item.config.className || 'Ôn THPT'}</strong>
                            </div>
                            {(item.config.teacherName || item.config.teacherUsername) && (
                              <div className="flex items-center justify-between">
                                <span>Giáo viên giao đề:</span>
                                <strong className="text-emerald-900">
                                  {item.config.teacherName || `@${item.config.teacherUsername}`}
                                </strong>
                              </div>
                            )}
                          </div>

                          {item.config.teacherNote && (
                            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 italic line-clamp-2">
                              💬 &ldquo;{item.config.teacherNote}&rdquo;
                            </div>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const shouldShuffle = item.config.shuffleQuestions !== false;
                              const shouldShuffleOpt = item.config.shuffleOptions !== false;
                              const prepared = prepareExamForStudent(
                                item.exam,
                                shouldShuffle,
                                createUniqueShuffleSeed(item.exam.id),
                                shouldShuffleOpt
                              );
                              setActiveExamShuffleMeta({
                                rawExam: item.exam,
                                shuffleQuestions: shouldShuffle,
                                shuffleOptions: shouldShuffleOpt,
                              });
                              setActiveExam(prepared);
                              setCustomExamDuration(item.config.durationMinutes || item.exam.durationMinutes || 50);
                              setActiveTeacherNote(item.config.teacherNote);
                              setActiveAssignedTeacher({
                                username: item.config.teacherUsername,
                                fullName: item.config.teacherName,
                              });
                              setStudentEntryConfig(null);
                              setCurrentStudentInfo({
                                name: studentProfile.name || '',
                                studentClass: item.config.className || studentProfile.studentClass || '12A1',
                                studentId: studentProfile.studentId || '',
                              });
                              setUserAnswers(null);
                              setExamResult(null);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="flex-1 px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer active:scale-95"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>Vào Làm Bài Ngay (Không Giới Hạn)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSavedQrAssignments(removeStudentQrAssignment(item.exam.id));
                            }}
                            className="p-2 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title="Gỡ đề này khỏi danh sách đã lưu trên thiết bị"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Tài liệu & Đề Tham Khảo người dùng đăng tải lên hệ thống */}
            <ProvincialAndOfficialExamsView
              key="reference_exams"
              fixedCategory="reference_exam"
              embeddedSection={true}
              externalOpenUploadSignal={referenceUploadTrigger}
              currentUser={currentUser}
              uploadedExams={uploadedExams}
              onUploadExamSuccess={handleUploadExamSuccess}
              onDeleteUploadedExam={handleDeleteUploadedExam}
              onRefreshUploadedExams={() => fetchAuthorizedUploadedExams(true)}
              lastSyncedAt={lastUploadedExamsSyncAt}
              onStartExam={(exam) => handleStartExamAttempt(exam, true)}
              onAssignQr={(exam) => handleAssignQrAttempt(exam)}
              onPrintExam={(exam) => handleOpenPrint(exam)}
              canDownloadDocuments={canDownloadDocuments}
              onRequireVipUpgrade={() => openVipUpgradeModal('default')}
              onRequireLogin={handleOpenLoginWithReason}
              requireLoginForStartExam={true}
            />

            {/* Standard Exams Library */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                      Đề Tham Khảo Chuẩn Hóa
                    </h2>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      24 Mã Đề Chuẩn (101 - 124)
                    </span>
                    {examList.some((e) => {
                      const c = parseInt(e.code, 10);
                      return isNaN(c) || c < 101 || c > 124;
                    }) && (
                      <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-600" />
                        1 Mã Đề Ngẫu Nhiên Vừa Tạo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Trọn bộ 24 mã đề chuẩn hóa cố định (101 - 124) chuẩn ma trận 24 câu trắc nghiệm + 4 câu đúng/sai thực tiễn. Hỗ trợ tải file Word (.doc) và in ấn / lưu PDF.
                  </p>
                </div>

                {/* Fast Code Filter Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <select
                      value={examCodeFilter}
                      onChange={(e) => {
                        if (isLoyalMember) {
                          openVipUpgradeModal('default');
                          return;
                        }
                        setExamCodeFilter(e.target.value);
                        if (e.target.value !== 'all') {
                          setCodeRange('all');
                        }
                      }}
                      className="text-xs font-semibold bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                    >
                      <option value="all">-- Chọn xem 1 mã đề cụ thể --</option>
                      {examList.map((e) => {
                        const num = parseInt(e.code, 10);
                        const isRandom = isNaN(num) || num < 101 || num > 124;
                        return (
                          <option key={e.code} value={e.code}>
                            Mã đề {e.code} {isRandom ? '(Đề ngẫu nhiên mới tạo)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              </div>

              {/* Thông báo khóa Kho đề & Tải tài liệu từ ngày thứ 16 đối với Thành viên */}
              {isLoyalMember && (
                <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="p-2 rounded-xl bg-amber-200 text-amber-900 shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="text-xs sm:text-sm text-amber-950">
                      <p className="font-extrabold">
                        Từ Ngày Thứ 16: Đã Khóa Kho Đề Và Không Được Tải Tài Liệu
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        Gói <strong>Giáo viên (50.000đ · 90 ngày)</strong> được sử dụng đầy đủ tất cả tính năng trong <strong>15 ngày đầu</strong>; từ <strong>ngày thứ 16</strong> hệ thống khóa <strong>Kho đề (24 mã đề thi chuẩn hóa &amp; tạo đề ngẫu nhiên)</strong> và <strong>không được tải tài liệu</strong>. Hãy nâng cấp <strong>Giáo viên VIP (200.000đ · 365 ngày)</strong> để mở khóa toàn bộ.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsSponsorQrModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center cursor-pointer shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Nâng Cấp Giáo Viên VIP (200.000đ)</span>
                  </button>
                </div>
              )}

              {/* Group Range Pills */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-xl border border-slate-200 text-xs">
                <span className="text-slate-500 font-medium px-2 py-1">Nhóm mã đề:</span>
                {[
                  { id: 'all', label: `Tất cả (${examList.length} đề)` },
                  { id: '101-110', label: 'Mã 101 - 110' },
                  { id: '111-120', label: 'Mã 111 - 120' },
                  { id: '121-124', label: 'Mã 121 - 124' },
                ].map((rng) => (
                  <button
                    key={rng.id}
                    onClick={() => {
                      if (isLoyalMember) {
                        openVipUpgradeModal('default');
                        return;
                      }
                      setCodeRange(rng.id as any);
                      setExamCodeFilter('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                      codeRange === rng.id && examCodeFilter === 'all'
                        ? 'bg-emerald-700 text-white font-semibold shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    }`}
                  >
                    {rng.label}
                  </button>
                ))}
              </div>

              {/* Alert banner when 1 random exam has just been generated */}
              {randomExamAlert && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs transition-all">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                      <Sparkles className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {randomExamAlert}
                      </p>
                      <p className="text-xs text-emerald-700">
                        Hệ thống duy trì trọn bộ 24 mã đề chuẩn hóa (101 - 124) kết hợp các mã đề ngẫu nhiên mới tạo.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      onClick={() => {
                        setExamCodeFilter('all');
                        setCodeRange('all');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-white hover:bg-emerald-100/70 rounded-lg transition-colors border border-emerald-200 cursor-pointer"
                    >
                      Xem toàn bộ kho đề
                    </button>
                    <button
                      onClick={() => setRandomExamAlert(null)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg transition-colors cursor-pointer"
                      title="Đóng thông báo"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Informative indicator when filtered to a specific code */}
              {examCodeFilter !== 'all' && (
                <div className="flex items-center justify-between bg-white border border-slate-200 px-4 py-2.5 rounded-lg text-xs shadow-2xs">
                  <span className="text-slate-600">
                    Đang xem 1 mã đề: <strong className="text-slate-900 font-mono font-bold">Mã Đề {examCodeFilter}</strong>
                    {!['101', '102', '103', '104', '105', '106'].includes(examCodeFilter) &&
                      (parseInt(examCodeFilter, 10) > 124 || isNaN(parseInt(examCodeFilter, 10))) && (
                        <span className="ml-2 text-amber-700 font-medium">(1 mã đề ngẫu nhiên vừa tạo)</span>
                      )}
                  </span>
                  <button
                    onClick={() => {
                      setExamCodeFilter('all');
                      setCodeRange('all');
                    }}
                    className="font-semibold text-emerald-700 hover:text-emerald-800 underline transition-colors cursor-pointer"
                  >
                    Xem lại toàn bộ 24 đề thi →
                  </button>
                </div>
              )}

              {/* Grid of exam cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {examList
                  .filter((e) => {
                    if (examCodeFilter !== 'all') {
                      return e.code === examCodeFilter;
                    }
                    if (codeRange !== 'all') {
                      const num = parseInt(e.code, 10);
                      if (isNaN(num)) return true;
                      if (codeRange === '101-110') return num >= 101 && num <= 110;
                      if (codeRange === '111-120') return num >= 111 && num <= 120;
                      if (codeRange === '121-124') return num >= 121 && num <= 124;
                    }
                    return true;
                  })
                  .map((exam) => (
                    <ExamCard
                      key={exam.id}
                      exam={exam}
                      onStartExam={(e) => handleStartExamAttempt(e, true)}
                      onAssignQr={(e) => handleAssignQrAttempt(e)}
                      onDownloadExam={(e) => handleOpenPrint(e)}
                      isGuest={!currentUser}
                      canDownload={canDownloadDocuments}
                      canUseExamCard={!isLoyalMember}
                      requireLoginForExam={true}
                    />
                  ))}
              </div>
            </section>
              </div>
            )}
          </div>
        )}

        {currentTab === 'users' && (
          <SheetUserManagementView
            currentUser={currentUser}
            onOpenLogin={() => handleOpenLoginWithReason('Vui lòng đăng nhập tài khoản Admin để truy cập Quản lý người dùng!')}
          />
        )}

        {currentTab === 'mistakes' && (
          <MistakeAnalyticsView
            currentUser={currentUser}
            onOpenLogin={handleOpenLoginWithReason}
          />
        )}

        {currentTab === 'admin' && (
          <AdminScoreDashboard
            currentUser={currentUser}
            onOpenLogin={handleOpenLoginWithReason}
          />
        )}

        {(currentTab === 'grade10' || currentTab === 'grade11' || currentTab === 'grade12') && (
          <ChapterReviewView
            activeGrade={
              currentTab === 'grade10' ? '10' : currentTab === 'grade11' ? '11' : '12'
            }
            activeMode={gradeViewMode}
            onChangeMode={setGradeViewMode}
            currentUser={currentUser}
            canDownloadDocuments={canDownloadDocuments}
            canDownloadKhbd={canDownloadKhbd}
            isFreeTrialTier={isFreeTrialTier}
            onRequireLogin={handleOpenLoginWithReason}
            onRequireVipUpgrade={(reason) => openVipUpgradeModal(reason || 'default')}
            onStartExam={(exam) => handleStartExamAttempt(exam)}
            onAssignQr={(exam) => handleAssignQrAttempt(exam)}
            onPrintExam={(exam) => handleOpenPrint(exam)}
            uploadedExams={uploadedExams}
            onUploadExamSuccess={handleUploadExamSuccess}
            onDeleteUploadedExam={handleDeleteUploadedExam}
          />
        )}

        {/* Bộ theo dõi lượt truy cập chạy ngầm (ẩn hoàn toàn trên giao diện người dùng) */}
        <RealtimeVisitorStatsCard
          currentUser={currentUser}
          studentProfile={studentProfile}
          currentTab={currentTab}
          isTakingExam={Boolean(activeExam && !examResult)}
          activeExamCode={activeExam?.code}
          hiddenUI={true}
        />
      </main>

      {/* Teacher Assign Exam QR Modal */}
      {assignQrExam && (
        <AssignExamQRModal
          isOpen={Boolean(assignQrExam)}
          onClose={() => setAssignQrExam(null)}
          exam={assignQrExam}
          availableExams={[
            ...examList,
            ...BUILTIN_PROVINCIAL_AND_OFFICIAL_EXAMS,
            ...uploadedExams,
          ]}
          currentUser={currentUser}
          onStartDirect={(exam, cfg) => {
            const sourceRaw =
              assignQrExam && assignQrExam.id === exam.id ? assignQrExam : exam;
            setSavedQrAssignments(
              saveStudentQrAssignment(sourceRaw, {
                examId: sourceRaw.id,
                examCode: sourceRaw.code,
                className: cfg.className,
                durationMinutes: cfg.durationMinutes,
                shuffleQuestions: cfg.shuffleQuestions,
                shuffleOptions: cfg.shuffleOptions,
                teacherNote: cfg.teacherNote,
                teacherUsername: cfg.teacherUsername || currentUser?.username,
                teacherName: cfg.teacherName || currentUser?.fullName,
              })
            );
            setActiveExamShuffleMeta({
              rawExam: sourceRaw,
              shuffleQuestions: Boolean(cfg.shuffleQuestions),
              shuffleOptions: cfg.shuffleOptions !== false,
            });
            setActiveExam(exam);
            setCustomExamDuration(cfg.durationMinutes);
            setActiveTeacherNote(cfg.teacherNote);
            setActiveAssignedTeacher({
              username: cfg.teacherUsername || currentUser?.username,
              fullName: cfg.teacherName || currentUser?.fullName,
            });
            setStudentEntryConfig(null);
            setCurrentStudentInfo({
              name: studentProfile.name || '',
              studentClass: cfg.className || studentProfile.studentClass || '12A1',
              studentId: studentProfile.studentId || '',
            });
          }}
        />
      )}

      {/* Student Entry Card / Modal */}
      {studentEntryConfig && (
        <StudentEntryModal
          exam={studentEntryConfig.exam}
          initialName={studentProfile.name}
          classroom={studentEntryConfig.className || studentProfile.studentClass}
          initialStudentId={studentProfile.studentId}
          durationMinutes={studentEntryConfig.durationMinutes}
          teacherNote={studentEntryConfig.teacherNote}
          onStart={handleStudentStart}
          onCancel={() => setStudentEntryConfig(null)}
        />
      )}

      {/* Matrix Guide Modal */}
      <MatrixGuideModal
        isOpen={isMatrixModalOpen}
        onClose={() => setIsMatrixModalOpen(false)}
      />

      {/* Print Exam Modal */}
      <PrintExamModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        exam={printExamTarget}
        studentProfile={studentProfile}
        canDownloadDocuments={canDownloadDocuments}
        onRequireVipUpgrade={() => {
          setIsPrintModalOpen(false);
          openVipUpgradeModal('default');
        }}
      />

      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => {
          setIsLoginModalOpen(false);
          setLoginPromptReason(null);
        }}
        onLoginSuccess={(user, isFirst) => {
          setLoginPromptReason(null);
          handleLoginSuccess(user, isFirst);
        }}
        reason={loginPromptReason}
      />

      {/* Student Supabase Doc Modal from QR / Link */}
      {supabaseModalDocId && (
        <StudentSupabaseDocModal
          docId={supabaseModalDocId}
          onClose={() => {
            setSupabaseModalDocId(null);
            const url = new URL(window.location.href);
            url.searchParams.delete('supabaseDocId');
            window.history.replaceState({}, '', url.toString());
          }}
          onStartOnlineExam={(exam, teacherInfo) => {
            setActiveExam(exam);
            setActiveAssignedTeacher(
              teacherInfo?.username || teacherInfo?.fullName
                ? {
                    username: teacherInfo.username,
                    fullName: teacherInfo.fullName,
                  }
                : undefined
            );
            setCustomExamDuration(exam.durationMinutes || 50);
            setActiveTeacherNote(undefined);
            setStudentEntryConfig(null);
            setCurrentStudentInfo({
              name: studentProfile.name || currentUser?.fullName || '',
              studentClass: studentProfile.studentClass || currentUser?.className || '12A1',
              studentId: studentProfile.studentId || '',
            });
            setUserAnswers(null);
            setExamResult(null);
            setScoreSyncState({ status: 'idle' });
            setLastSubmittedRecord(null);
            setSupabaseModalDocId(null);
            const url = new URL(window.location.href);
            url.searchParams.delete('supabaseDocId');
            window.history.replaceState({}, '', url.toString());
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* Sponsor QR Lightbox Modal */}
      {isSponsorQrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsSponsorQrModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border-2 border-amber-300 space-y-4 relative animate-in fade-in zoom-in-95 duration-150 my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsSponsorQrModalOpen(false)}
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
              title="Đóng"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center justify-center text-center gap-2 px-4">
              <span className="p-2 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                <Sparkles className="w-5 h-5" />
              </span>
              <p className="text-sm sm:text-base font-bold text-emerald-950 leading-snug text-center">
                Quét cú QR nhẹ nhàng, bạn chính thức là &quot;NHÀ TÀI TRỢ THIÊN THẦN&quot; giúp dự án sinh tồn &amp; phát triển
              </p>
            </div>

            {/* Các hạng mức thành viên trong Modal */}
            <div className="space-y-2 text-xs">
              <div className="px-3.5 py-2.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-950 shadow-2xs">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>💎 Giáo viên VIP</span>
                  <span className="font-mono text-cyan-800 tabular-nums">200.000đ · 365 ngày</span>
                </div>
                <p className="text-[11px] text-cyan-800 mt-0.5">Mở khóa toàn bộ tính năng &amp; kho tài liệu</p>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 shadow-2xs">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>🎓 Học sinh VIP</span>
                  <span className="font-mono text-sky-800 tabular-nums">100.000đ · 365 ngày</span>
                </div>
                <p className="text-[11px] text-sky-800 mt-0.5">Ôn luyện &amp; tải đề · Không được giao bài cho thành viên khác</p>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-purple-50 border border-purple-200 text-purple-950 shadow-2xs">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>🎁 Trải nghiệm (Free)</span>
                  <span className="font-mono text-purple-800 tabular-nums">7 ngày</span>
                </div>
                <p className="text-[11px] text-purple-800 mt-0.5">Chỉ 3 lượt tải tài liệu · Không được tải KHBD</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 flex justify-center">
              <img
                src="/assets/aistudio/df666ece8b190b475208_a4469d11.jpg"
                alt='Quét cú QR nhẹ nhàng, bạn chính thức là "NHÀ TÀI TRỢ THIÊN THẦN" giúp dự án sinh tồn & phát triển'
                className="w-full max-w-[300px] h-auto object-contain rounded-lg shadow-xs"
              />
            </div>

            <div className="text-center">
              <button
                onClick={() => setIsSponsorQrModalOpen(false)}
                className="px-5 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
              >
                Đóng cửa sổ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restricted Modal for Giáo viên (50.000đ), Học sinh (50.000đ), or Trải nghiệm (free) */}
      {isDownloadRestrictedModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsDownloadRestrictedModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border-2 border-amber-300 space-y-4 relative animate-in fade-in zoom-in-95 duration-150 my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsDownloadRestrictedModalOpen(false)}
              className="absolute top-3.5 right-3.5 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
              title="Đóng"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                {isFreeTrialTier && downloadRestrictionReason === 'khbd_trial_blocked'
                  ? 'Gói Trải Nghiệm (Free · 7 Ngày): Không Được Tải KHBD'
                  : isFreeTrialTier
                  ? 'Gói Trải Nghiệm (Free · 7 Ngày): Đã Hết 3 Lượt Tải Tài Liệu'
                  : isStudentMemberTier
                  ? 'Gói Học Sinh VIP (100.000đ): Không Được Giao Bài Cho Thành Viên Khác'
                  : 'Từ Ngày Thứ 16: Đã Khóa Kho Đề Và Không Được Tải Tài Liệu'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {isFreeTrialTier && downloadRestrictionReason === 'khbd_trial_blocked' ? (
                  <>
                    Tài khoản của bạn thuộc gói <strong>Trải nghiệm (free · hạn dùng 7 ngày)</strong>: chỉ hỗ trợ <strong>tối đa 3 lượt tải tài liệu</strong> và <strong>không được tải Kế hoạch bài dạy (KHBD)</strong>. Bạn vẫn có thể xem trực tuyến toàn bộ KHBD; vui lòng nâng cấp gói <strong>Giáo viên VIP (200.000đ · hạn dùng 365 ngày)</strong> để tải trọn bộ KHBD (.doc) và tải tài liệu không giới hạn.
                  </>
                ) : isFreeTrialTier ? (
                  <>
                    Tài khoản của bạn thuộc gói <strong>Trải nghiệm (free · hạn dùng 7 ngày)</strong>: chỉ hỗ trợ <strong>3 lượt tải tài liệu</strong> và <strong>không được tải KHBD</strong> (giao bài qua mã QR không giới hạn). Vui lòng nâng cấp gói <strong>Học sinh VIP (100.000đ · hạn dùng 365 ngày)</strong> hoặc <strong>Giáo viên VIP (200.000đ · hạn dùng 365 ngày)</strong> để tải tài liệu và KHBD không giới hạn.
                  </>
                ) : isStudentMemberTier ? (
                  <>
                    Tài khoản của bạn thuộc gói <strong>Học sinh VIP (100.000đ · hạn dùng 365 ngày)</strong>: được mở khóa ôn luyện Kho đề và tải tài liệu trong 365 ngày, nhưng <strong>không được giao bài cho thành viên khác</strong>.
                  </>
                ) : (
                  <>
                    Tài khoản của bạn thuộc gói <strong>Giáo viên (50.000đ · hạn 90 ngày)</strong>: được sử dụng <strong>đầy đủ tính năng 15 ngày đầu</strong>, từ <strong>ngày thứ 16 khóa Kho đề và không được tải tài liệu</strong>.
                  </>
                )}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-950 space-y-1.5">
              <div className="font-bold flex items-center justify-between">
                <span>💎 Nâng cấp Giáo viên VIP (200.000đ)</span>
                <span className="font-mono text-cyan-800">Hạn dùng 365 ngày</span>
              </div>
              <p className="text-[11px] text-cyan-800">
                Mở khóa toàn bộ <strong>Kho đề (24 mã đề chuẩn hóa)</strong>, tải trọn bộ <strong>KHBD chuẩn CV 5512 – NLS 3456 – AI 2422 – ATM 6206 (.docx)</strong>, tính năng <strong>Tạo 1 đề thi ngẫu nhiên mới</strong>, <strong>Giao đề qua Mã QR</strong>, tải đề thi chuẩn hóa Word (.docx), xuất/in PDF và tải trọn bộ đề cương 24 chương SGK Lớp 10 · 11 · 12 suốt 365 ngày.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setIsDownloadRestrictedModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                onClick={() => {
                  setIsDownloadRestrictedModalOpen(false);
                  setIsSponsorQrModalOpen(true);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Xem Mã QR Nâng Cấp VIP</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 sm:py-6 text-center md:text-left text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-3">
          <span className="font-medium text-slate-600 leading-relaxed">
            HỌC LIỆU CÔNG NGHỆ NÔNG NGHIỆP THPT · Hệ Thống Ôn Tập &amp; Luyện Đề Chuẩn Chương Trình GDPT 2018
          </span>
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-2.5 gap-y-1 text-slate-500 shrink-0">
            <span className="font-semibold text-emerald-800">
              Đồng bộ Android · iOS · Windows
            </span>
            <span aria-hidden="true">·</span>
            <span>SGK Kết Nối Tri Thức</span>
            <span aria-hidden="true">·</span>
            <button
              onClick={() => setIsMatrixModalOpen(true)}
              className="text-slate-700 font-semibold hover:text-emerald-700 underline underline-offset-2 transition-colors cursor-pointer"
            >
              Ma trận đề thi
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
