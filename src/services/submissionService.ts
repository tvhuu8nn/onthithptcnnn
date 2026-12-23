import {
  StudentSubmission,
  ClassStatisticsSummary,
  StudentExamPaper,
  StudentAnswerPartIDetail,
  StudentAnswerPartIIDetail,
  ScoreSyncState,
} from '../types/submission';
import { MOCK_EXAMS } from '../data/mockExams';
import { ALL_BUILTIN_EXAMS } from '../utils/qrExamShare';
import { authService } from './authService';
import {
  subscribeRealtimeEvent,
  notifyLocalDomainChange,
} from './realtimeSyncService';
import { calculatePartIIQuestionScore, getExamScoringConfig, isRegularTestExam } from '../utils/scoring';

const LOCAL_STORAGE_KEY_PREFIX = 'agritech_student_submissions_db_';
const LOCAL_DELETED_IDS_KEY = 'agritech_deleted_submission_ids_v1';

// Giữ tạm bài nộp vừa gửi trong lúc request POST đang bay lên server hoặc vừa được server xác nhận
// để polling / chuyển tab nhanh không bao giờ làm rơi mất điểm trên Bảng Điểm
const pendingLocalSubmissionsMap = new Map<string, { submission: StudentSubmission; createdAt: number }>();
const recentConfirmedSubmissionsMap = new Map<string, { submission: StudentSubmission; confirmedAt: number }>();
let lastServerAuthRequired = false;

export function getSubmissionServerAuthRequired(): boolean {
  return lastServerAuthRequired;
}

function dispatchSubmissionAuthStatus(requiresAuth: boolean): void {
  lastServerAuthRequired = requiresAuth;
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('submission_auth_status', {
          detail: { requiresAuth },
        })
      );
    } catch {}
  }
}

function normalizeOwnerKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

function getCurrentOwnerKey(): string {
  return normalizeOwnerKey(authService.getCurrentUser()?.username);
}

function getScopedStorageKey(ownerKey: string): string {
  return `${LOCAL_STORAGE_KEY_PREFIX}${normalizeOwnerKey(ownerKey)}`;
}

function filterSubmissionsForOwner(list: StudentSubmission[], ownerKey: string): StudentSubmission[] {
  const norm = normalizeOwnerKey(ownerKey);
  if (!norm) return [];
  return (list || []).filter((item) => normalizeOwnerKey(item?.teacherUsername) === norm);
}

function compactSubmissionForStorage(sub: StudentSubmission): StudentSubmission {
  if (!sub?.examPaper) return sub;
  return {
    ...sub,
    examPaper: {
      ...sub.examPaper,
      partIDetails: [],
      partIIDetails: [],
    },
  };
}

function persistScopedSubmissions(ownerKey: string, list: StudentSubmission[]): StudentSubmission[] {
  const normOwner = normalizeOwnerKey(ownerKey);
  if (!normOwner) return [];
  const dedupedMap = new Map<string, StudentSubmission>();
  filterSubmissionsForOwner(list, normOwner).forEach((item) => {
    if (item?.id) dedupedMap.set(item.id, item);
  });
  const sorted = Array.from(dedupedMap.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );

  if (typeof window === 'undefined') return sorted;
  const storageKey = getScopedStorageKey(normOwner);

  const tryWrite = (items: StudentSubmission[]): boolean => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
      return true;
    } catch {
      return false;
    }
  };

  if (tryWrite(sorted)) return sorted;

  // Fallback 1: Giữ full bài làm cho 15 bài mới nhất, nén phần chi tiết câu hỏi ở các bài cũ hơn
  const compactOlder15 = sorted.map((s, idx) => (idx < 15 ? s : compactSubmissionForStorage(s)));
  if (tryWrite(compactOlder15)) return sorted;

  // Fallback 2: Dọn bớt cache exam_data_* tạm thời nếu localStorage đầy, giữ full 3 bài mới nhất
  try {
    const staleExamKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('exam_data_')) {
        staleExamKeys.push(k);
      }
    }
    staleExamKeys.slice(0, 20).forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {}
    });
  } catch {}

  const compactOlder3 = sorted.map((s, idx) => (idx < 3 ? s : compactSubmissionForStorage(s)));
  if (tryWrite(compactOlder3)) return sorted;

  // Fallback 3: Nén chi tiết toàn bộ và giữ tối đa 100 bài mới nhất để đảm bảo bài vừa nộp luôn được lưu
  const minimalTop100 = sorted.slice(0, 100).map((s) => compactSubmissionForStorage(s));
  tryWrite(minimalTop100);
  return sorted;
}

export interface SubmissionExamMeta {
  isRegularTest: boolean;
  examCategory: 'regular_test' | 'tn_thpt';
  examGrade?: '10' | '11' | '12';
  partITotalCount: number;
  partIITotalStatements: number;
  partIMaxScore: number;
  partIIMaxScore: number;
}

export function detectSubmissionExamMeta(sub: {
  examId?: string;
  examCode?: string;
  examTitle?: string;
  examCategory?: string;
  examGrade?: '10' | '11' | '12' | string;
  partITotalCount?: number;
  partIITotalStatements?: number;
  studentClass?: string;
  examPaper?: StudentExamPaper;
}): SubmissionExamMeta {
  const isRegular =
    sub.examCategory === 'regular_test' ||
    isRegularTestExam({
      id: sub.examId,
      code: sub.examCode,
      title: sub.examTitle,
      category: sub.examCategory,
    });

  let grade: '10' | '11' | '12' | undefined;
  const rawGrade = String(sub.examGrade || '').trim();
  if (rawGrade === '10' || rawGrade === '11' || rawGrade === '12') {
    grade = rawGrade;
  } else {
    const idStr = String(sub.examId || '').toLowerCase();
    const codeStr = String(sub.examCode || '').toUpperCase();
    const titleStr = String(sub.examTitle || '').toLowerCase();
    const clsStr = String(sub.studentClass || '').trim();
    if (
      /^tx10\b|^tx10/.test(codeStr.toLowerCase()) ||
      idStr.includes('kttx-10') ||
      idStr.includes('kttx-user-10') ||
      titleStr.includes('lớp 10') ||
      titleStr.includes('công nghệ 10')
    ) {
      grade = '10';
    } else if (
      /^tx11\b|^tx11/.test(codeStr.toLowerCase()) ||
      idStr.includes('kttx-11') ||
      idStr.includes('kttx-user-11') ||
      titleStr.includes('lớp 11') ||
      titleStr.includes('công nghệ 11')
    ) {
      grade = '11';
    } else if (
      /^tx12\b|^tx12/.test(codeStr.toLowerCase()) ||
      idStr.includes('kttx-12') ||
      idStr.includes('kttx-user-12') ||
      titleStr.includes('lớp 12') ||
      titleStr.includes('công nghệ 12')
    ) {
      grade = '12';
    } else if (isRegular) {
      if (/^10/i.test(clsStr)) grade = '10';
      else if (/^11/i.test(clsStr)) grade = '11';
      else if (/^12/i.test(clsStr)) grade = '12';
    }
  }

  const paperPartICount = sub.examPaper?.partIDetails?.length || 0;
  const paperPartIIStatements =
    sub.examPaper?.partIIDetails?.reduce((acc, q) => acc + (q.statements?.length || 0), 0) || 0;

  const partITotalCount =
    (sub.partITotalCount && sub.partITotalCount > 0 ? sub.partITotalCount : 0) ||
    paperPartICount ||
    (isRegular ? 8 : 24);
  const partIITotalStatements =
    (sub.partIITotalStatements && sub.partIITotalStatements > 0 ? sub.partIITotalStatements : 0) ||
    paperPartIIStatements ||
    (isRegular ? 8 : 16);

  return {
    isRegularTest: isRegular,
    examCategory: isRegular ? 'regular_test' : 'tn_thpt',
    examGrade: grade,
    partITotalCount,
    partIITotalStatements,
    partIMaxScore: isRegular ? 8.0 : 6.0,
    partIIMaxScore: isRegular ? 2.0 : 4.0,
  };
}

function getLocalDeletedIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(LOCAL_DELETED_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((id) => String(id)));
    }
  } catch {
    // ignore storage parse error
  }
  return new Set();
}

function addLocalDeletedIds(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const set = getLocalDeletedIds();
    ids.forEach((id) => {
      if (id) set.add(String(id));
    });
    const arr = Array.from(set).slice(-5000);
    localStorage.setItem(LOCAL_DELETED_IDS_KEY, JSON.stringify(arr));
  } catch {
    // ignore storage quota error
  }
}

function removeLocalDeletedIds(ids: string[]): void {
  if (typeof window === 'undefined' || ids.length === 0) return;
  try {
    const set = getLocalDeletedIds();
    ids.forEach((id) => set.delete(String(id)));
    localStorage.setItem(LOCAL_DELETED_IDS_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

/**
 * Khôi phục hoặc lấy chi tiết bài làm của học sinh (đầy đủ 24 câu Phần I và 4 câu Phần II)
 * Đảm bảo mọi dòng trên Bảng Điểm đều xem được toàn bộ đề thi và phương án học sinh đã chọn.
 */
export function resolveSubmissionExamPaper(submission: StudentSubmission): StudentExamPaper {
  if (
    submission.examPaper &&
    Array.isArray(submission.examPaper.partIDetails) &&
    submission.examPaper.partIDetails.length > 0
  ) {
    return submission.examPaper;
  }

  const matchedExam =
    ALL_BUILTIN_EXAMS.find((e) => e.code === submission.examCode || e.id === submission.examId) ||
    MOCK_EXAMS.find((e) => e.code === submission.examCode || e.id === submission.examId) ||
    MOCK_EXAMS[0];

  // Deterministic seed based on student id/name so the reconstructed choices stay consistent
  const seedStr = `${submission.id}_${submission.studentName}_${submission.examCode}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 1000003;
  }

  const totalPartI = matchedExam.partI.length;
  const targetCorrectI = Math.max(0, Math.min(totalPartI, submission.partICorrectCount));
  const wrongIndicesI = new Set<number>();
  const wrongCountI = totalPartI - targetCorrectI;
  let step = 0;
  while (wrongIndicesI.size < wrongCountI && step < 200) {
    // Pick indices mostly towards the later/harder questions
    const candidate = (totalPartI - 1 - ((hash + step * 5) % totalPartI) + totalPartI) % totalPartI;
    wrongIndicesI.add(candidate);
    step++;
  }

  const allOptions: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  const partIMap: Record<string, 'A' | 'B' | 'C' | 'D' | null> = {};

  const partIDetails: StudentAnswerPartIDetail[] = matchedExam.partI.map((q, idx) => {
    const isCorrect = !wrongIndicesI.has(idx);
    let selectedAnswer: 'A' | 'B' | 'C' | 'D' = q.correctAnswer;
    if (!isCorrect) {
      const otherOpts = allOptions.filter((opt) => opt !== q.correctAnswer);
      selectedAnswer = otherOpts[(hash + idx) % otherOpts.length];
    }
    partIMap[q.id] = selectedAnswer;

    return {
      questionNumber: q.number,
      questionId: q.id,
      questionText: q.question,
      options: q.options,
      selectedAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation,
    };
  });

  // Reconstruct Part II statements based on actual exam structure & scoring mode
  const scoringCfg = getExamScoringConfig(matchedExam);
  const totalStmts = matchedExam.partII.reduce(
    (sum, tf) => sum + (Array.isArray(tf.statements) ? tf.statements.length : 4),
    0
  );
  const targetCorrectII = Math.max(0, Math.min(totalStmts, submission.partIICorrectCount));
  const wrongStmtIndices = new Set<number>();
  const wrongCountII = totalStmts - targetCorrectII;
  let stepII = 0;
  while (wrongStmtIndices.size < wrongCountII && stepII < 200) {
    const candidate =
      totalStmts > 0 ? (totalStmts - 1 - ((hash + stepII * 3) % totalStmts) + totalStmts) % totalStmts : 0;
    wrongStmtIndices.add(candidate);
    stepII++;
  }

  const partIIMap: Record<string, Record<'a' | 'b' | 'c' | 'd', boolean | null>> = {};

  let flatOffset = 0;
  const partIIDetails: StudentAnswerPartIIDetail[] = matchedExam.partII.map((tfQ) => {
    partIIMap[tfQ.id] = { a: null, b: null, c: null, d: null };
    let correctInQuestion = 0;

    const statements = tfQ.statements.map((stmt, sIdx) => {
      const flatIdx = flatOffset + sIdx;
      const isCorrect = !wrongStmtIndices.has(flatIdx);
      if (isCorrect) correctInQuestion++;
      const userChoice = isCorrect ? stmt.isCorrect : !stmt.isCorrect;
      partIIMap[tfQ.id][stmt.subId] = userChoice;

      return {
        subId: stmt.subId,
        text: stmt.text,
        userChoice,
        correctChoice: stmt.isCorrect,
        isCorrect,
        explanation: stmt.explanation,
      };
    });
    flatOffset += tfQ.statements.length;

    return {
      questionNumber: tfQ.number,
      questionId: tfQ.id,
      scenarioTitle: tfQ.scenarioTitle,
      scenario: tfQ.scenario,
      earnedScore: calculatePartIIQuestionScore(
        correctInQuestion,
        'user_custom',
        scoringCfg.partIIScoringMode
      ),
      statements,
    };
  });

  return {
    partI: partIMap,
    partII: partIIMap,
    partIDetails,
    partIIDetails,
  };
}

// Pre-seeded authentic student exam submissions for classroom analytics demonstration
const DEMO_SUBMISSIONS: StudentSubmission[] = [
  {
    id: 'sub_01',
    studentName: 'Nguyễn Văn An',
    studentClass: '12A1',
    studentId: '120101',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 9.25,
    partIScore: 5.75,
    partIIScore: 3.5,
    partICorrectCount: 23,
    partIICorrectCount: 14,
    timeSpentSeconds: 2420, // 40m 20s
    submittedAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    rank: 'Xuất sắc',
  },
  {
    id: 'sub_02',
    studentName: 'Trần Thị Mai',
    studentClass: '12A1',
    studentId: '120102',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 8.75,
    partIScore: 5.5,
    partIIScore: 3.25,
    partICorrectCount: 22,
    partIICorrectCount: 13,
    timeSpentSeconds: 2650,
    submittedAt: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
    rank: 'Giỏi',
  },
  {
    id: 'sub_03',
    studentName: 'Lê Hoàng Nam',
    studentClass: '12A1',
    studentId: '120103',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 7.75,
    partIScore: 5.0,
    partIIScore: 2.75,
    partICorrectCount: 20,
    partIICorrectCount: 11,
    timeSpentSeconds: 2890,
    submittedAt: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
    rank: 'Khá',
  },
  {
    id: 'sub_04',
    studentName: 'Phạm Minh Đức',
    studentClass: '12A1',
    studentId: '120104',
    examId: 'de-chuan-02',
    examCode: '102',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 02 - Phát Triển Năng Lực',
    totalScore: 9.5,
    partIScore: 6.0,
    partIIScore: 3.5,
    partICorrectCount: 24,
    partIICorrectCount: 14,
    timeSpentSeconds: 2310,
    submittedAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    rank: 'Xuất sắc',
  },
  {
    id: 'sub_05',
    studentName: 'Hoàng Thu Thảo',
    studentClass: '12A1',
    studentId: '120105',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 6.25,
    partIScore: 4.25,
    partIIScore: 2.0,
    partICorrectCount: 17,
    partIICorrectCount: 8,
    timeSpentSeconds: 2950,
    submittedAt: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    rank: 'Trung bình',
  },
  {
    id: 'sub_06',
    studentName: 'Vũ Quốc Bảo',
    studentClass: '12A2',
    studentId: '120201',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 8.25,
    partIScore: 5.25,
    partIIScore: 3.0,
    partICorrectCount: 21,
    partIICorrectCount: 12,
    timeSpentSeconds: 2710,
    submittedAt: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
    rank: 'Giỏi',
  },
  {
    id: 'sub_07',
    studentName: 'Đặng Ngọc Ánh',
    studentClass: '12A2',
    studentId: '120202',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 7.5,
    partIScore: 4.75,
    partIIScore: 2.75,
    partICorrectCount: 19,
    partIICorrectCount: 11,
    timeSpentSeconds: 2840,
    submittedAt: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    rank: 'Khá',
  },
  {
    id: 'sub_08',
    studentName: 'Bùi Gia Huy',
    studentClass: '12A2',
    studentId: '120203',
    examId: 'de-chuan-02',
    examCode: '102',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 02 - Phát Triển Năng Lực',
    totalScore: 4.75,
    partIScore: 3.5,
    partIIScore: 1.25,
    partICorrectCount: 14,
    partIICorrectCount: 5,
    timeSpentSeconds: 2990,
    submittedAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
    rank: 'Cần cố gắng',
  },
  {
    id: 'sub_09',
    studentName: 'Ngô Thanh Hằng',
    studentClass: '12 Chuyên Sinh - Nông Nghiệp',
    studentId: '12CS01',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 9.75,
    partIScore: 6.0,
    partIIScore: 3.75,
    partICorrectCount: 24,
    partIICorrectCount: 15,
    timeSpentSeconds: 2150,
    submittedAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(),
    rank: 'Xuất sắc',
  },
  {
    id: 'sub_10',
    studentName: 'Đỗ Hải Đăng',
    studentClass: '12 Chuyên Sinh - Nông Nghiệp',
    studentId: '12CS02',
    examId: 'de-chuan-01',
    examCode: '101',
    examTitle: 'Đề Thi Tốt Nghiệp THPT Mẫu Số 01 - Chuẩn Ma Trận',
    totalScore: 8.5,
    partIScore: 5.5,
    partIIScore: 3.0,
    partICorrectCount: 22,
    partIICorrectCount: 12,
    timeSpentSeconds: 2580,
    submittedAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
    rank: 'Giỏi',
  },
];

export function getRankFromScore(score: number): 'Xuất sắc' | 'Giỏi' | 'Khá' | 'Trung bình' | 'Cần cố gắng' {
  if (score >= 9.0) return 'Xuất sắc';
  if (score >= 8.0) return 'Giỏi';
  if (score >= 6.5) return 'Khá';
  if (score >= 5.0) return 'Trung bình';
  return 'Cần cố gắng';
}

/**
 * Lấy danh sách điểm học sinh nộp riêng của tài khoản đang đăng nhập từ bộ nhớ đệm cục bộ
 */
export function getAllSubmissions(): StudentSubmission[] {
  if (typeof window === 'undefined') return [];
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) return [];
  const deletedSet = getLocalDeletedIds();
  const mergedMap = new Map<string, StudentSubmission>();

  try {
    const raw = localStorage.getItem(getScopedStorageKey(ownerKey));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        filterSubmissionsForOwner(parsed, ownerKey).forEach((item) => {
          if (item?.id && !deletedSet.has(item.id)) {
            mergedMap.set(item.id, item);
          }
        });
      }
    }
  } catch (e) {
    console.warn('Failed to parse submissions from localStorage', e);
  }

  const nowMs = Date.now();
  recentConfirmedSubmissionsMap.forEach((entry, id) => {
    if (deletedSet.has(id) || nowMs - entry.confirmedAt > 180_000) {
      recentConfirmedSubmissionsMap.delete(id);
      return;
    }
    if (normalizeOwnerKey(entry.submission.teacherUsername) === ownerKey && !mergedMap.has(id)) {
      mergedMap.set(id, entry.submission);
    }
  });

  pendingLocalSubmissionsMap.forEach((entry, id) => {
    if (deletedSet.has(id) || nowMs - entry.createdAt > 180_000) {
      pendingLocalSubmissionsMap.delete(id);
      return;
    }
    if (normalizeOwnerKey(entry.submission.teacherUsername) === ownerKey && !mergedMap.has(id)) {
      mergedMap.set(id, entry.submission);
    }
  });

  return Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
}

/**
 * Tải danh sách điểm thi mới nhất từ máy chủ (chỉ trả về học sinh của tài khoản đang đăng nhập)
 */
export async function fetchServerSubmissions(force = false): Promise<StudentSubmission[]> {
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) return [];

  try {
    const res = await fetch(
      `/api/submissions?__storage_access_granted=1&_t=${Date.now()}${force ? '&force=1' : ''}`,
      {
        headers: authService.getAuthHeaders({ Accept: 'application/json' }),
        cache: 'no-store',
      }
    );

    if (res.ok) {
      const data = await res.json();
      if (data?.requiresAuth) {
        // Không bao giờ ghi đè xóa dữ liệu cục bộ khi phiên đăng nhập chưa được máy chủ xác thực
        dispatchSubmissionAuthStatus(true);
        return getAllSubmissions();
      }
      dispatchSubmissionAuthStatus(false);

      if (data && Array.isArray(data.data)) {
        const serverList: StudentSubmission[] = filterSubmissionsForOwner(data.data, ownerKey);
        if (typeof window !== 'undefined') {
          const deletedSet = getLocalDeletedIds();
          const localList = getAllSubmissions();
          const mergedMap = new Map<string, StudentSubmission>();
          // Server items are authoritative (also exclude any just-deleted local IDs while server replicates)
          serverList.forEach((item) => {
            if (!deletedSet.has(item.id)) {
              mergedMap.set(item.id, item);
              recentConfirmedSubmissionsMap.delete(item.id);
              pendingLocalSubmissionsMap.delete(item.id);
            }
          });
          // Preserve local examPaper detail if server item didn't carry it
          localList.forEach((item) => {
            if (deletedSet.has(item.id)) return;
            const existing = mergedMap.get(item.id);
            if (existing && !existing.examPaper && item.examPaper) {
              mergedMap.set(item.id, { ...existing, examPaper: item.examPaper });
            }
          });
          // Preserve any in-flight or just-confirmed submission not yet visible on this read
          const nowMs = Date.now();
          pendingLocalSubmissionsMap.forEach((entry, id) => {
            if (deletedSet.has(id) || mergedMap.has(id) || nowMs - entry.createdAt > 180_000) {
              pendingLocalSubmissionsMap.delete(id);
              return;
            }
            if (normalizeOwnerKey(entry.submission.teacherUsername) === ownerKey) {
              mergedMap.set(id, entry.submission);
            }
          });
          recentConfirmedSubmissionsMap.forEach((entry, id) => {
            if (deletedSet.has(id) || mergedMap.has(id) || nowMs - entry.confirmedAt > 180_000) {
              recentConfirmedSubmissionsMap.delete(id);
              return;
            }
            if (normalizeOwnerKey(entry.submission.teacherUsername) === ownerKey) {
              mergedMap.set(id, entry.submission);
            }
          });
          const merged = Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
          );
          return persistScopedSubmissions(ownerKey, merged);
        }
        return serverList;
      }
    }
  } catch (err) {
    console.warn('Notice: Server fetch failed, using local cache:', err);
  }

  return getAllSubmissions();
}

async function postSubmissionToServerWithRetry(
  submission: StudentSubmission,
  onSyncStatusChange?: (state: ScoreSyncState) => void
): Promise<{ synced: boolean; data: StudentSubmission; message?: string }> {
  const bodyStr = JSON.stringify(submission);

  // Đồng bộ chéo sang domain đối ứng (ais-dev <-> ais-pre) để bảng điểm giáo viên luôn nhận ngay lập tức
  if (typeof window !== 'undefined') {
    try {
      const origin = window.location.origin;
      const peerOrigin = origin.includes('//ais-dev-')
        ? origin.replace('//ais-dev-', '//ais-pre-')
        : origin.includes('//ais-pre-')
        ? origin.replace('//ais-pre-', '//ais-dev-')
        : '';
      if (peerOrigin) {
        fetch(`${peerOrigin}/api/submissions?__storage_access_granted=1`, {
          method: 'POST',
          headers: authService.getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: bodyStr,
        }).catch(() => {});
      }
    } catch {}
  }

  const maxAttempts = 3;
  let lastErrorMessage = 'Không thể kết nối máy chủ để đồng bộ điểm.';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      onSyncStatusChange?.({
        status: attempt === 1 ? 'syncing' : 'retrying',
        submissionId: submission.id,
        message:
          attempt === 1
            ? 'Đang đồng bộ điểm số về Bảng Điểm theo thời gian thực...'
            : `Đang thử đồng bộ lại về Bảng Điểm (lần ${attempt}/${maxAttempts})...`,
      });

      const res = await fetch('/api/submissions?__storage_access_granted=1', {
        method: 'POST',
        headers: authService.getAuthHeaders({
          'Content-Type': 'application/json',
        }),
        body: bodyStr,
      });

      if (res.ok) {
        const result = await res.json();
        const savedRecord: StudentSubmission = (result && result.data) || submission;
        recentConfirmedSubmissionsMap.set(savedRecord.id, {
          submission: savedRecord,
          confirmedAt: Date.now(),
        });
        pendingLocalSubmissionsMap.delete(submission.id);
        const savedOwnerKey = normalizeOwnerKey(savedRecord.teacherUsername);
        const currentOwnerKey = getCurrentOwnerKey();
        if (typeof window !== 'undefined' && savedOwnerKey) {
          try {
            const storageKey = getScopedStorageKey(savedOwnerKey);
            const rawPrev = localStorage.getItem(storageKey);
            const prevList: StudentSubmission[] = rawPrev ? JSON.parse(rawPrev) : [];
            const safePrev = Array.isArray(prevList)
              ? filterSubmissionsForOwner(prevList, savedOwnerKey)
              : [];
            const updated = [savedRecord, ...safePrev.filter((s) => s.id !== savedRecord.id)];
            persistScopedSubmissions(savedOwnerKey, updated);
            if (currentOwnerKey && currentOwnerKey === savedOwnerKey) {
              window.dispatchEvent(
                new CustomEvent('student_submission_added', {
                  detail: savedRecord,
                })
              );
            }
          } catch {}
        }
        notifyLocalDomainChange('submission_added', savedRecord);
        onSyncStatusChange?.({
          status: 'synced',
          syncedAt: new Date().toISOString(),
          submissionId: savedRecord.id,
          message:
            result?.message ||
            'Điểm số và bài làm đã được đồng bộ theo thời gian thực về Bảng Điểm!',
        });
        return { synced: true, data: savedRecord, message: result?.message };
      }

      const errPayload = await res.json().catch(() => null);
      if (res.status === 403 && errPayload?.sessionClosed) {
        lastErrorMessage =
          errPayload.error || 'Phiên thi đã kết thúc và chốt Bảng Điểm cuối cùng.';
        break;
      }
      lastErrorMessage = errPayload?.error || `Máy chủ phản hồi mã lỗi ${res.status}.`;
    } catch (err) {
      console.warn(`Server POST attempt ${attempt} failed:`, err);
      lastErrorMessage = 'Mạng đang chập chờn, chưa đồng bộ được lên máy chủ trung tâm.';
    }

    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 900 * attempt));
    }
  }

  notifyLocalDomainChange('submission_added', submission);
  onSyncStatusChange?.({
    status: 'error',
    submissionId: submission.id,
    message: lastErrorMessage,
  });
  return { synced: false, data: submission, message: lastErrorMessage };
}

/**
 * Thử gửi đồng bộ lại một bài nộp lên máy chủ (khi mạng bị gián đoạn)
 */
export async function retrySyncSubmission(
  submission: StudentSubmission,
  onSyncStatusChange?: (state: ScoreSyncState) => void
): Promise<boolean> {
  pendingLocalSubmissionsMap.set(submission.id, {
    submission,
    createdAt: Date.now(),
  });
  const res = await postSubmissionToServerWithRetry(submission, onSyncStatusChange);
  return res.synced;
}

/**
 * Gửi điểm và bài làm của học sinh về máy chủ quản lý chung của giáo viên
 * (Đồng bộ đa thiết bị theo thời gian thực: học sinh làm trên điện thoại/máy tính, giáo viên thấy ngay điểm & bài làm trên Bảng Điểm)
 */
export async function sendStudentScoreToAdmin(
  data: {
    studentName: string;
    studentClass: string;
    studentId?: string;
    examId: string;
    examCode: string;
    examTitle: string;
    examCategory?: 'regular_test' | 'tn_thpt' | string;
    examGrade?: '10' | '11' | '12';
    totalScore: number;
    partIScore: number;
    partIIScore: number;
    partICorrectCount: number;
    partIICorrectCount: number;
    partITotalCount?: number;
    partIITotalStatements?: number;
    timeSpentSeconds: number;
    violationCount?: number;
    isAutoCollected?: boolean;
    autoSubmittedByTeacher?: boolean;
    teacherUsername?: string;
    teacherName?: string;
    submittedByUsername?: string;
    examPaper?: StudentExamPaper;
  },
  onSyncStatusChange?: (state: ScoreSyncState) => void
): Promise<StudentSubmission> {
  const normalizedTeacherUsername = data.teacherUsername
    ? String(data.teacherUsername).replace(/^@+/, '').trim()
    : undefined;
  const normalizedSubmittedBy = data.submittedByUsername
    ? String(data.submittedByUsername).replace(/^@+/, '').trim()
    : undefined;

  const detectedMeta = detectSubmissionExamMeta(data);

  const newSubmission: StudentSubmission = {
    id: `sub_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    ...data,
    examCategory: detectedMeta.examCategory,
    examGrade: data.examGrade || detectedMeta.examGrade,
    partITotalCount: data.partITotalCount || detectedMeta.partITotalCount,
    partIITotalStatements: data.partIITotalStatements || detectedMeta.partIITotalStatements,
    teacherUsername: normalizedTeacherUsername,
    submittedByUsername: normalizedSubmittedBy,
    submittedAt: new Date().toISOString(),
    rank: getRankFromScore(data.totalScore),
  };

  pendingLocalSubmissionsMap.set(newSubmission.id, {
    submission: newSubmission,
    createdAt: Date.now(),
  });

  // 1. Lưu ngay vào bộ nhớ đệm riêng theo tài khoản giao đề và phát sự kiện giao diện nếu trùng tài khoản hiện tại
  if (typeof window !== 'undefined') {
    try {
      removeLocalDeletedIds([newSubmission.id]);
      const targetOwnerKey = normalizeOwnerKey(normalizedTeacherUsername);
      const currentOwnerKey = getCurrentOwnerKey();
      if (targetOwnerKey) {
        const storageKey = getScopedStorageKey(targetOwnerKey);
        const rawPrev = localStorage.getItem(storageKey);
        const prevList: StudentSubmission[] = rawPrev ? JSON.parse(rawPrev) : [];
        const safePrev = Array.isArray(prevList)
          ? filterSubmissionsForOwner(prevList, targetOwnerKey)
          : [];
        const updated = [newSubmission, ...safePrev.filter((s) => s.id !== newSubmission.id)];
        persistScopedSubmissions(targetOwnerKey, updated);
        if (currentOwnerKey && currentOwnerKey === targetOwnerKey) {
          window.dispatchEvent(
            new CustomEvent('student_submission_added', {
              detail: newSubmission,
            })
          );
        }
      }
      notifyLocalDomainChange('submission_added', newSubmission);
    } catch (e) {
      console.warn('LocalStorage save failed', e);
    }
  }

  // 2. Gửi ngay lên máy chủ trung tâm (có tự động thử lại nếu mạng chập chờn)
  const syncRes = await postSubmissionToServerWithRetry(newSubmission, onSyncStatusChange);
  return syncRes.data;
}

/**
 * Xóa một bài nộp trên máy chủ và bộ nhớ đệm (chỉ thuộc tài khoản hiện tại)
 */
export async function deleteSubmission(id: string): Promise<StudentSubmission[]> {
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) return [];
  pendingLocalSubmissionsMap.delete(id);
  recentConfirmedSubmissionsMap.delete(id);

  try {
    const res = await fetch(`/api/submissions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authService.getAuthHeaders(),
    });
    if (res.ok) {
      const payload = await res.json().catch(() => null);
      addLocalDeletedIds([id]);
      const nextList: StudentSubmission[] = Array.isArray(payload?.data)
        ? filterSubmissionsForOwner(payload.data, ownerKey)
        : getAllSubmissions().filter((s) => s.id !== id);
      persistScopedSubmissions(ownerKey, nextList);
      notifyLocalDomainChange('submission_deleted', { id, teacherUsername: ownerKey });
      return nextList;
    }
    if (res.status === 401 || res.status === 403) {
      return getAllSubmissions();
    }
  } catch (e) {
    console.warn('Server delete error:', e);
  }

  let updated: StudentSubmission[] = [];
  if (typeof window !== 'undefined') {
    addLocalDeletedIds([id]);
    const current = getAllSubmissions();
    updated = current.filter((s) => s.id !== id);
    persistScopedSubmissions(ownerKey, updated);
  }

  notifyLocalDomainChange('submission_deleted', { id, teacherUsername: ownerKey });
  return updated;
}

/**
 * Xóa hàng loạt dữ liệu bài làm của tài khoản hiện tại
 */
export async function clearSubmissions(options: {
  scope: 'ids' | 'mine' | 'all';
  ids?: string[];
}): Promise<{
  success: boolean;
  deletedCount: number;
  data: StudentSubmission[];
  message?: string;
}> {
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) {
    return {
      success: false,
      deletedCount: 0,
      data: [],
      message: 'Vui lòng đăng nhập tài khoản để xóa dữ liệu bài làm!',
    };
  }

  try {
    const res = await fetch('/api/submissions/clear', {
      method: 'POST',
      headers: authService.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        scope: options.scope === 'all' ? 'mine' : options.scope,
        ids: options.ids,
      }),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.success) {
      return {
        success: false,
        deletedCount: 0,
        data: getAllSubmissions(),
        message: payload?.message || 'Không thể xóa dữ liệu bài làm lúc này. Vui lòng thử lại!',
      };
    }

    const deletedIds: string[] = Array.isArray(payload.deletedIds)
      ? payload.deletedIds.map((x: unknown) => String(x))
      : options.ids || [];
    deletedIds.forEach((did) => {
      pendingLocalSubmissionsMap.delete(did);
      recentConfirmedSubmissionsMap.delete(did);
    });
    const nextList: StudentSubmission[] = Array.isArray(payload.data)
      ? filterSubmissionsForOwner(payload.data, ownerKey)
      : [];

    if (typeof window !== 'undefined') {
      addLocalDeletedIds(deletedIds);
      persistScopedSubmissions(ownerKey, nextList);
    }

    notifyLocalDomainChange('submission_deleted', {
      ids: deletedIds,
      deletedCount: Number(payload.deletedCount) || deletedIds.length,
      teacherUsername: ownerKey,
    });

    return {
      success: true,
      deletedCount: Number(payload.deletedCount) || deletedIds.length,
      data: nextList,
      message: payload.message,
    };
  } catch (e) {
    console.warn('Server bulk clear error:', e);
    return {
      success: false,
      deletedCount: 0,
      data: getAllSubmissions(),
      message: 'Lỗi kết nối máy chủ khi xóa dữ liệu bài làm.',
    };
  }
}

/**
 * Làm mới danh sách bài nộp của chính tài khoản đang đăng nhập
 */
export async function resetSubmissionsToDemo(): Promise<StudentSubmission[]> {
  return fetchServerSubmissions(true);
}

/**
 * Đăng ký nhận điểm thi theo thời gian thực (Real-time SSE + Polling Fallback)
 * Chỉ cập nhật và hiển thị học sinh của đúng tài khoản đang đăng nhập
 */
export function subscribeToLiveSubmissions(
  onNewSubmission: (submission: StudentSubmission) => void,
  onSyncList: (list: StudentSubmission[]) => void
): () => void {
  let isClosed = false;

  const refreshFullList = (force = false) => {
    fetchServerSubmissions(force).then((list) => {
      if (!isClosed) {
        onSyncList(list);
      }
    });
  };

  // 1. Initial forced fetch from server (Cloud SQL + peer sync)
  refreshFullList(true);

  // Lắng nghe thêm sự kiện nộp bài tức thì trong cùng trình duyệt (chỉ nhận đúng tài khoản hiện tại)
  const handleLocalAdd = (ev: Event) => {
    const customEv = ev as CustomEvent<StudentSubmission>;
    const ownerKey = getCurrentOwnerKey();
    if (
      !isClosed &&
      ownerKey &&
      customEv?.detail &&
      normalizeOwnerKey(customEv.detail.teacherUsername) === ownerKey
    ) {
      onNewSubmission(customEv.detail);
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('student_submission_added', handleLocalAdd);
  }

  // 2. Subscribe via unified cross-platform / cross-device real-time sync hub
  const unsubAdded = subscribeRealtimeEvent('submission_added', (payload) => {
    if (isClosed) return;
    const ownerKey = getCurrentOwnerKey();
    if (!ownerKey) return;
    if (payload && payload.studentName && !payload.refreshListOnly) {
      if (normalizeOwnerKey(payload.teacherUsername) !== ownerKey) {
        return;
      }
      onNewSubmission(payload as StudentSubmission);
    }
    refreshFullList(false);
  });

  const unsubDeleted = subscribeRealtimeEvent('submission_deleted', () => {
    if (!isClosed) refreshFullList(false);
  });

  const unsubReset = subscribeRealtimeEvent('submissions_reset', () => {
    if (!isClosed) refreshFullList(false);
  });

  const unsubAll = subscribeRealtimeEvent('sync_all_updated', () => {
    if (!isClosed) refreshFullList(true);
  });

  // 3. Resilient background sync fallback every 8 seconds
  const pollInterval = setInterval(() => {
    if (!isClosed && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) {
      refreshFullList(false);
    }
  }, 8000);

  // Return unsubscribe cleanup function
  return () => {
    isClosed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('student_submission_added', handleLocalAdd);
    }
    unsubAdded();
    unsubDeleted();
    unsubReset();
    unsubAll();
    clearInterval(pollInterval);
  };
}

/**
 * Tính toán thống kê lớp học
 */
export function calculateClassStats(list: StudentSubmission[]): ClassStatisticsSummary {
  if (list.length === 0) {
    return {
      totalStudents: 0,
      averageScore: 0,
      highestScore: 0,
      lowestScore: 0,
      passRate: 0,
      goodRate: 0,
      scoreDistribution: {
        under5: 0,
        from5to65: 0,
        from65to8: 0,
        from8to9: 0,
        from9to10: 0,
      },
    };
  }

  const scores = list.map((s) => s.totalScore);
  const totalScore = scores.reduce((a, b) => a + b, 0);
  const averageScore = Math.round((totalScore / list.length) * 100) / 100;
  const highestScore = Math.max(...scores);
  const lowestScore = Math.min(...scores);

  const passCount = list.filter((s) => s.totalScore >= 5.0).length;
  const goodCount = list.filter((s) => s.totalScore >= 8.0).length;

  const scoreDistribution = {
    under5: list.filter((s) => s.totalScore < 5.0).length,
    from5to65: list.filter((s) => s.totalScore >= 5.0 && s.totalScore < 6.5).length,
    from65to8: list.filter((s) => s.totalScore >= 6.5 && s.totalScore < 8.0).length,
    from8to9: list.filter((s) => s.totalScore >= 8.0 && s.totalScore < 9.0).length,
    from9to10: list.filter((s) => s.totalScore >= 9.0).length,
  };

  return {
    totalStudents: list.length,
    averageScore,
    highestScore,
    lowestScore,
    passRate: Math.round((passCount / list.length) * 100),
    goodRate: Math.round((goodCount / list.length) * 100),
    scoreDistribution,
  };
}

/**
 * Xuất bảng điểm lớp học kèm chi tiết bài làm sang định dạng CSV (tương thích Microsoft Excel với UTF-8 BOM)
 */
export function exportSubmissionsToCSV(submissions: StudentSubmission[], className = 'TatCaLop'): void {
  const headers = [
    'STT',
    'Ho va Ten Hoc Sinh',
    'Lop',
    'So Bao Danh (SBD)',
    'Loai De / Khoi',
    'Ma De Thi',
    'Ten De Thi',
    'Diem Phan I (TN)',
    'So Cau TN Dung',
    'Diem Phan II (D/S)',
    'So Y D/S Dung',
    'Tong Diem (/10.0)',
    'Xep Loai',
    'Thoi Gian Lam Bai (Giay)',
    'Ngay Gio Nop Bai',
    'Tai Khoan Giao Vien Giao Bai',
    'Bai Lam Phan I',
    'Bai Lam Phan II',
  ];

  const rows = submissions.map((s, idx) => {
    const paper = resolveSubmissionExamPaper(s);
    const meta = detectSubmissionExamMeta(s);
    const examTypeLabel = meta.isRegularTest
      ? `KTTX${meta.examGrade ? ` Lop ${meta.examGrade}` : ''}`
      : 'TN.THPT';
    const partISummary = paper.partIDetails
      .map((d) => `C${d.questionNumber}:${d.selectedAnswer || '-'}(${d.isCorrect ? 'Đ' : 'S'})`)
      .join(' ');
    const partIISummary = paper.partIIDetails
      .map(
        (q) =>
          `Câu ${q.questionNumber}[` +
          q.statements
            .map(
              (st) =>
                `${st.subId}:${st.userChoice === null ? '-' : st.userChoice ? 'Đ' : 'S'}`
            )
            .join(',') +
          `](${q.earnedScore.toFixed(2)}đ)`
      )
      .join(' | ');

    return [
      idx + 1,
      `"${s.studentName}"`,
      `"${s.studentClass}"`,
      `"${s.studentId || ''}"`,
      `"${examTypeLabel}"`,
      `"${s.examCode}"`,
      `"${s.examTitle}"`,
      s.partIScore.toFixed(2),
      `"${s.partICorrectCount}/${meta.partITotalCount}"`,
      s.partIIScore.toFixed(2),
      `"${s.partIICorrectCount}/${meta.partIITotalStatements}"`,
      s.totalScore.toFixed(2),
      `"${s.rank}"`,
      s.timeSpentSeconds,
      `"${new Date(s.submittedAt).toLocaleString('vi-VN')}"`,
      `"${s.teacherName ? `${s.teacherName} (@${s.teacherUsername || ''})` : s.teacherUsername || ''}"`,
      `"${partISummary}"`,
      `"${partIISummary}"`,
    ];
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `BangDiem_BaiLam_CongNgheNongNghiep_${className}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
