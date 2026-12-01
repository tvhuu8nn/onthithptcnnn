import { Exam, UserExamAnswers, ExamResultSummary, PartIIScoreBreakdown } from '../types/exam';

export type ScoringMethod = 'user_custom' | 'moet_standard';

export interface ExamScoringConfig {
  isRegularTest: boolean;
  partIIScoringMode: 'moet_progressive' | 'linear_025';
  pointPerPartI: number;
  maxPartIPoints: number;
  partIPointCap: number | null;
  partIMaxScoredQuestions: number | null;
  maxPartIIPoints: number;
  pointPerPartIIStatement: number | null;
}

/**
 * Nhận diện đề thuộc thẻ Kiểm tra thường xuyên (Lớp 10, Lớp 11, Lớp 12)
 * - Thẻ TN.THPT và các đề chuẩn THPT trả về false (giữ nguyên thang điểm cũ).
 */
export function isRegularTestExam(
  exam?: Partial<Pick<Exam, 'id' | 'code' | 'title' | 'partIIScoringMode' | 'category'>> | null
): boolean {
  if (!exam) return false;
  const category = String(exam.category || '').toLowerCase().trim();
  if (category === 'regular_test') return true;
  if (exam.partIIScoringMode === 'linear_025') return true;
  const id = String(exam.id || '').toLowerCase().trim();
  if (id.startsWith('kttx-')) return true;
  const code = String(exam.code || '').toUpperCase().trim();
  if (/^TX(10|11|12)/.test(code)) return true;
  const title = String(exam.title || '').toLowerCase();
  if (title.includes('kiểm tra thường xuyên')) return true;
  return false;
}

/**
 * Tính cấu hình thang điểm chuẩn của đề thi:
 * - Thẻ Kiểm tra thường xuyên (Lớp 10, 11, 12):
 *   + Phần I (Trắc nghiệm): 1,0 điểm/câu, tối đa 8,0 điểm / 8 câu
 *   + Phần II (Đúng/Sai): mỗi ý nhỏ đúng được 0,25 điểm/ý
 * - Thẻ TN.THPT (giữ nguyên như cũ):
 *   + Phần I: chia đều quỹ điểm còn lại (chuẩn 24 câu × 0,25đ = 6,0đ; nếu không có Phần II thì 10,0đ)
 *   + Phần II: thang lũy tiến Bộ GD&ĐT (1 ý: 0,1đ · 2 ý: 0,25đ · 3 ý: 0,5đ · 4 ý: 1,0đ)
 */
export function getExamScoringConfig(
  exam: Partial<Pick<Exam, 'id' | 'code' | 'partI' | 'partII' | 'partIIScoringMode' | 'category'>>
): ExamScoringConfig {
  const partICount = Array.isArray(exam.partI) ? exam.partI.length : 0;
  const partIIList = Array.isArray(exam.partII) ? exam.partII : [];
  const partIICount = partIIList.length;
  const isRegularTest = isRegularTestExam(exam);

  if (isRegularTest) {
    const pointPerPartI = 1.0;
    const partIPointCap = 8.0;
    const partIMaxScoredQuestions = 8;
    const maxPartIPoints = Math.min(partIPointCap, Math.round(partICount * pointPerPartI * 100) / 100);
    const totalStatements = partIIList.reduce(
      (sum, tf) => sum + (Array.isArray(tf.statements) ? tf.statements.length : 4),
      0
    );
    const maxPartIIPoints = Math.round(totalStatements * 0.25 * 100) / 100;

    return {
      isRegularTest: true,
      partIIScoringMode: 'linear_025',
      pointPerPartI,
      maxPartIPoints,
      partIPointCap,
      partIMaxScoredQuestions,
      maxPartIIPoints,
      pointPerPartIIStatement: 0.25,
    };
  }

  // TN.THPT & các đề khác: giữ nguyên công thức cũ
  const maxPartIIPoints = partIICount * 1.0;
  const totalPartIPoints = partIICount > 0 ? Math.max(0, 10.0 - maxPartIIPoints) : 10.0;
  const pointPerPartI = partICount > 0 ? totalPartIPoints / partICount : 0;

  return {
    isRegularTest: false,
    partIIScoringMode: 'moet_progressive',
    pointPerPartI,
    maxPartIPoints: partICount > 0 ? totalPartIPoints : 0,
    partIPointCap: null,
    partIMaxScoredQuestions: null,
    maxPartIIPoints,
    pointPerPartIIStatement: null,
  };
}

/**
 * Tính điểm cho 1 câu hỏi đúng/sai:
 * - Chế độ 'linear_025' (Kiểm tra thường xuyên Lớp 10, 11, 12): mỗi ý nhỏ đúng 0,25 điểm
 *   (1 ý: 0,25đ · 2 ý: 0,50đ · 3 ý: 0,75đ · 4 ý: 1,00đ)
 * - Chế độ mặc định 'moet_progressive' (TN.THPT): 1 ý: 0,1đ · 2 ý: 0,25đ · 3 ý: 0,5đ · 4 ý: 1,0đ
 */
export function calculatePartIIQuestionScore(
  correctCount: number,
  _method: ScoringMethod = 'user_custom',
  partIIScoringMode: 'moet_progressive' | 'linear_025' = 'moet_progressive'
): number {
  if (partIIScoringMode === 'linear_025') {
    const safeCount = Math.max(0, Math.floor(correctCount));
    return Math.round(safeCount * 0.25 * 100) / 100;
  }
  if (correctCount === 4) return 1.0;
  if (correctCount === 3) return 0.5;
  if (correctCount === 2) return 0.25;
  if (correctCount === 1) return 0.1;
  return 0.0;
}

export function evaluateExam(
  exam: Exam,
  userAnswers: UserExamAnswers,
  scoringMethod: ScoringMethod = 'user_custom'
): ExamResultSummary {
  let partIScore = 0;
  let partICorrectCount = 0;

  const domainScores = {
    crop: { correct: 0, total: 0, score: 0 },
    husbandry: { correct: 0, total: 0, score: 0 },
    forestry: { correct: 0, total: 0, score: 0 },
    aquaculture: { correct: 0, total: 0, score: 0 },
  };

  const levelScores = {
    NB: { correct: 0, total: 0 },
    TH: { correct: 0, total: 0 },
    VD: { correct: 0, total: 0 },
  };

  const scoringConfig = getExamScoringConfig(exam);
  const { pointPerPartI, partIPointCap, partIIScoringMode } = scoringConfig;

  // Evaluate Part I
  // - Kiểm tra thường xuyên (Lớp 10, 11, 12): 1,0đ/câu, tối đa 8,0đ/8 câu
  // - TN.THPT: giữ nguyên công thức cũ (chuẩn 24 câu × 0,25đ = 6,0đ)
  exam.partI.forEach((q) => {
    const domainBucket = domainScores[q.domain] || domainScores.aquaculture;
    const levelBucket = levelScores[q.level] || levelScores.NB;
    domainBucket.total += 1;
    levelBucket.total += 1;

    const selected = userAnswers.partI[q.id];
    if (selected === q.correctAnswer) {
      partICorrectCount += 1;
      const earnedForQuestion =
        partIPointCap !== null
          ? Math.max(0, Math.min(pointPerPartI, partIPointCap - partIScore))
          : pointPerPartI;
      partIScore += earnedForQuestion;
      domainBucket.correct += 1;
      domainBucket.score += earnedForQuestion;
      levelBucket.correct += 1;
    }
  });

  // Evaluate Part II (True/False questions)
  // - Kiểm tra thường xuyên (Lớp 10, 11, 12): mỗi ý nhỏ đúng 0,25đ/ý
  // - TN.THPT: giữ nguyên thang lũy tiến Bộ GD&ĐT (0,1 / 0,25 / 0,5 / 1,0)
  let partIIScore = 0;
  let partIICorrectStatementsCount = 0;
  const partIIQuestionsScore: Record<string, PartIIScoreBreakdown> = {};

  exam.partII.forEach((tfQ) => {
    let questionCorrectStatements = 0;
    const userAnswersForQ = userAnswers.partII[tfQ.id] || { a: null, b: null, c: null, d: null };

    tfQ.statements.forEach((stmt) => {
      const levelBucket = levelScores[stmt.level] || levelScores.NB;
      levelBucket.total += 1;
      const userChoice = userAnswersForQ[stmt.subId];
      if (userChoice !== null && userChoice === stmt.isCorrect) {
        questionCorrectStatements += 1;
        partIICorrectStatementsCount += 1;
        levelBucket.correct += 1;
      }
    });

    const questionScore = calculatePartIIQuestionScore(
      questionCorrectStatements,
      scoringMethod,
      partIIScoringMode
    );
    partIIScore += questionScore;

    partIIQuestionsScore[tfQ.id] = {
      correctStatementsCount: questionCorrectStatements,
      earnedScore: questionScore,
    };

    // Attribute to domain
    const domainBucket = domainScores[tfQ.domain] || domainScores.aquaculture;
    domainBucket.score += questionScore;
    domainBucket.total += tfQ.statements.length; // 4 statements
    domainBucket.correct += questionCorrectStatements;
  });

  // Round scores to 2 decimal places
  const roundedPartIScore =
    partIPointCap !== null
      ? Math.min(partIPointCap, Math.round(partIScore * 100) / 100)
      : Math.round(partIScore * 100) / 100;
  const roundedPartIIScore = Math.round(partIIScore * 100) / 100;
  const totalScore = Math.min(10.0, Math.round((roundedPartIScore + roundedPartIIScore) * 100) / 100);

  return {
    examId: exam.id,
    examCode: exam.code,
    examTitle: exam.title,
    completedAt: new Date().toISOString(),
    totalScore,
    partIScore: roundedPartIScore,
    partIIScore: roundedPartIIScore,
    partICorrectCount,
    partIICorrectStatementsCount,
    partIIQuestionsScore,
    domainScores,
    levelScores,
    timeSpentSeconds: userAnswers.timeSpentSeconds,
    studentInfo: userAnswers.studentInfo,
    violationCount: userAnswers.violationCount || 0,
  };
}
