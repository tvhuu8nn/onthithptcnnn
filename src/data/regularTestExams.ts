import {
  CHAPTER_REVIEW_DATA,
  ChapterMCQItem,
  ChapterReviewItem,
  ChapterTFQuestion,
  CognitiveLevel as ReviewCognitiveLevel,
} from './chapterReviewData';
import { GRADE_10_EXAMS_BY_CHAPTER } from './grade10PracticeExams';
import { GRADE_11_EXAMS_BY_CHAPTER } from './grade11PracticeExams';
import { GRADE_12_EXAMS_BY_CHAPTER } from './grade12ChapterExams';
import {
  CognitiveLevel,
  Exam,
  GradeLevel,
  MultipleChoiceQuestion,
  SubjectDomain,
  TrueFalseQuestion,
  TrueFalseStatement,
} from '../types/exam';

export interface RegularTestExam extends Exam {
  grade: GradeLevel;
  chapterId: string;
  chapterNumber: string;
  chapterTitle: string;
  bookTitle: string;
  semester: 'HK1' | 'HK2';
  testIndexInChapter: 1 | 2 | 3 | 4 | 5;
  domain: SubjectDomain;
  domainLabel: string;
  matrixSummary: {
    nb: number;
    th: number;
    vd: number;
    tfCount: number;
    tfNb: number;
    tfTh: number;
    tfVd: number;
    nbScore: number;
    thScore: number;
    vdScore: number;
  };
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;
const REGULAR_TESTS_PER_CHAPTER = 5;

function mapReviewLevel(level: ReviewCognitiveLevel): CognitiveLevel {
  if (level === 'biet') return 'NB';
  if (level === 'hieu') return 'TH';
  return 'VD';
}

function getDomainLabel(domain: SubjectDomain): string {
  switch (domain) {
    case 'crop':
      return 'Công nghệ Trồng trọt';
    case 'husbandry':
      return 'Công nghệ Chăn nuôi';
    case 'forestry':
      return 'Công nghệ Lâm nghiệp';
    case 'aquaculture':
      return 'Công nghệ Thủy sản';
  }
}

function isAllowedDomainForGrade(grade: GradeLevel, domain: SubjectDomain): boolean {
  if (grade === '10') return domain === 'crop';
  if (grade === '11') return domain === 'husbandry';
  return domain === 'forestry' || domain === 'aquaculture';
}

function resolveSemester(chapter: ChapterReviewItem, chapterIndexInGrade: number): 'HK1' | 'HK2' {
  if (chapter.grade === '10') {
    return chapterIndexInGrade < 4 ? 'HK1' : 'HK2';
  }
  if (chapter.grade === '11') {
    return chapterIndexInGrade < 3 ? 'HK1' : 'HK2';
  }
  // Lớp 12: 3 chương Lâm nghiệp (HK1) + 7 chương Thủy sản (HK2)
  return chapter.domain === 'forestry' ? 'HK1' : 'HK2';
}

function convertReviewMcq(
  item: ChapterMCQItem,
  chapter: ChapterReviewItem,
  examCode: string,
  qNumber: number
): MultipleChoiceQuestion {
  const correctKey = OPTION_KEYS[item.correctIndex] || 'A';
  return {
    id: `kttx-${examCode.toLowerCase()}-p1-${qNumber}`,
    number: qNumber,
    grade: chapter.grade,
    domain: chapter.domain,
    level: mapReviewLevel(item.level),
    question: item.question,
    options: {
      A: item.options[0],
      B: item.options[1],
      C: item.options[2],
      D: item.options[3],
    },
    correctAnswer: correctKey,
    explanation: item.explanation,
    textbookRef: `${chapter.chapterNumber}: ${chapter.chapterTitle} (${chapter.bookTitle})`,
  };
}

function convertReviewTf(
  item: ChapterTFQuestion,
  chapter: ChapterReviewItem,
  examCode: string,
  qNumber: number
): TrueFalseQuestion {
  const statements = item.statements.map((st) => ({
    subId: st.label,
    text: st.text,
    level: mapReviewLevel(st.level),
    isCorrect: st.isTrue,
    explanation: st.explanation,
  })) as [TrueFalseStatement, TrueFalseStatement, TrueFalseStatement, TrueFalseStatement];

  return {
    id: `kttx-${examCode.toLowerCase()}-p2-${qNumber}`,
    number: qNumber,
    domain: chapter.domain,
    scenarioTitle: `${chapter.chapterNumber}: ${chapter.chapterTitle}`,
    scenario: item.context,
    citation: item.citation,
    chartData: item.chartData,
    tableData: item.tableData,
    statements,
    textbookRef: `${chapter.chapterNumber}: ${chapter.chapterTitle} (${chapter.bookTitle})`,
  };
}

/**
 * Tạo 5 Đề Kiểm tra thường xuyên cho mỗi chương (mỗi đề đúng 10 câu · tỉ lệ 4:3:3 · mỗi ý Đ/S = 0,25 điểm):
 *  - Phần I: 6 câu trắc nghiệm ABCD (1,0 điểm/câu = 6,0 điểm) gồm 3 Biết (3,0đ) · 2 Hiểu (2,0đ) · 1 Vận dụng (1,0đ)
 *  - Phần II: 4 câu Đúng/Sai (16 ý × 0,25 điểm/ý = 4,0 điểm) gồm 4 ý Biết (1,0đ) · 4 ý Hiểu (1,0đ) · 8 ý Vận dụng (2,0đ)
 *  - Tổng toàn đề (10 câu · 10,0 điểm): Biết 4,0đ (40%) : Hiểu 3,0đ (30%) : Vận dụng 3,0đ (30%) = chuẩn tỉ lệ 4:3:3!
 */
function buildChapterRegularTests(
  chapter: ChapterReviewItem,
  chapterIndexInGrade: number
): RegularTestExam[] {
  const chapterNumIdx = chapterIndexInGrade + 1;
  const semester = resolveSemester(chapter, chapterIndexInGrade);

  const nbPool: MultipleChoiceQuestion[] = [];
  const thPool: MultipleChoiceQuestion[] = [];
  const vdPool: MultipleChoiceQuestion[] = [];
  const seenQuestions = new Set<string>();

  const tfPool: TrueFalseQuestion[] = [];
  const seenTfScenarios = new Set<string>();

  if (!isAllowedDomainForGrade(chapter.grade, chapter.domain)) {
    return [];
  }

  const pushMcq = (q: MultipleChoiceQuestion) => {
    // Tuyệt đối chỉ lấy câu hỏi đúng khối lớp & đúng phân môn của chương hiện tại
    if (q.grade && q.grade !== chapter.grade) return;
    if (!isAllowedDomainForGrade(chapter.grade, q.domain)) return;
    if (q.domain !== chapter.domain) return;

    const key = q.question.trim().toLowerCase().slice(0, 120);
    if (!key || seenQuestions.has(key)) return;
    seenQuestions.add(key);
    const normalized: MultipleChoiceQuestion = {
      ...q,
      grade: chapter.grade,
      domain: chapter.domain,
    };
    if (normalized.level === 'NB') nbPool.push(normalized);
    else if (normalized.level === 'TH') thPool.push(normalized);
    else vdPool.push(normalized);
  };

  const pushTf = (tf: TrueFalseQuestion) => {
    // Tuyệt đối chỉ lấy câu Đúng/Sai đúng phân môn của khối lớp & chương hiện tại
    if (!isAllowedDomainForGrade(chapter.grade, tf.domain)) return;
    if (tf.domain !== chapter.domain) return;

    const key = tf.scenario.trim().toLowerCase().slice(0, 120);
    if (!key || seenTfScenarios.has(key)) return;
    seenTfScenarios.add(key);
    tfPool.push({
      ...tf,
      domain: chapter.domain,
    });
  };

  // 1. Nguồn câu hỏi cốt lõi từ CHAPTER_REVIEW_DATA của chính chương đó
  chapter.mcqQuestions.forEach((item, idx) => {
    pushMcq(convertReviewMcq(item, chapter, `TMP${chapterNumIdx}`, idx + 1));
  });
  (chapter.tfQuestions || []).forEach((item, idx) => {
    pushTf(convertReviewTf(item, chapter, `TMP${chapterNumIdx}`, idx + 1));
  });

  // 2. Bổ sung ngân hàng câu hỏi chuyên sâu theo chương từ bộ đề luyện tập của chính chương đó
  const chapterPracticeExams: Exam[] =
    chapter.grade === '10'
      ? GRADE_10_EXAMS_BY_CHAPTER[chapter.id] || []
      : chapter.grade === '11'
      ? GRADE_11_EXAMS_BY_CHAPTER[chapter.id] || []
      : GRADE_12_EXAMS_BY_CHAPTER[chapter.id] || [];

  chapterPracticeExams.forEach((practiceExam) => {
    practiceExam.partI.forEach((q) => pushMcq(q));
    practiceExam.partII.forEach((tf) => pushTf(tf));
  });

  // Tách xoay vòng deterministic theo 5 đề để tối ưu độ đa dạng giữa 5 đề trong cùng chương
  const pickFromPoolForTest = (
    pool: MultipleChoiceQuestion[],
    count: number,
    testZeroIdx: number,
    usedKeys: Set<string>
  ): MultipleChoiceQuestion[] => {
    if (pool.length === 0 || count <= 0) return [];
    const result: MultipleChoiceQuestion[] = [];
    const stride = Math.max(1, Math.floor(pool.length / REGULAR_TESTS_PER_CHAPTER));
    const startOffset = (testZeroIdx * stride) % pool.length;

    for (let step = 0; step < pool.length && result.length < count; step++) {
      const candidate = pool[(startOffset + step) % pool.length];
      const key = candidate.question.trim().toLowerCase().slice(0, 120);
      if (usedKeys.has(key)) continue;
      usedKeys.add(key);
      result.push(candidate);
    }
    return result;
  };

  const allFallback = [...nbPool, ...thPool, ...vdPool];
  const orderRank: Record<CognitiveLevel, number> = { NB: 0, TH: 1, VD: 2 };

  return ([1, 2, 3, 4, 5] as const).map((testIdx) => {
    const testZeroIdx = testIdx - 1;
    const code = `TX${chapter.grade}C${chapterNumIdx}0${testIdx}`;
    const examId = `kttx-${chapter.id}-de0${testIdx}`;

    // Chọn 4 câu Phần II (Đúng/Sai — 16 ý × 0,25 điểm = 4,0 điểm)
    const pickedTfs: TrueFalseQuestion[] = [];
    if (tfPool.length > 0) {
      const tfStride = Math.max(1, Math.floor(tfPool.length / REGULAR_TESTS_PER_CHAPTER));
      const tfStart = (testZeroIdx * tfStride) % tfPool.length;
      const usedTfIdx = new Set<number>();
      for (let step = 0; step < tfPool.length && pickedTfs.length < 4; step++) {
        const idx = (tfStart + step) % tfPool.length;
        if (usedTfIdx.has(idx)) continue;
        usedTfIdx.add(idx);
        pickedTfs.push(tfPool[idx]);
      }
    }

    const partII: TrueFalseQuestion[] = pickedTfs.map((tf, idx) => ({
      ...tf,
      id: `${examId}-p2-${idx + 1}`,
      number: idx + 1,
    }));

    // Đếm chính xác số ý NB / TH / VD ở Phần II (mỗi ý = 0,25đ)
    let tfNb = 0;
    let tfTh = 0;
    let tfVd = 0;
    partII.forEach((tf) => {
      tf.statements.forEach((st) => {
        if (st.level === 'NB') tfNb++;
        else if (st.level === 'TH') tfTh++;
        else tfVd++;
      });
    });

    // Tính số câu Phần I (6 câu × 1,0đ = 6,0đ) sao cho tổng toàn đề đạt ĐÚNG 4,0đ Biết : 3,0đ Hiểu : 3,0đ Vận dụng (4:3:3)
    const targetNb = Math.max(0, Math.min(6, Math.round(4.0 - tfNb * 0.25)));
    const targetTh = Math.max(0, Math.min(6 - targetNb, Math.round(3.0 - tfTh * 0.25)));
    const targetVd = Math.max(0, 6 - targetNb - targetTh);

    const usedMcqKeys = new Set<string>();
    const pickedMcqs: MultipleChoiceQuestion[] = [
      ...pickFromPoolForTest(nbPool, targetNb, testZeroIdx, usedMcqKeys),
      ...pickFromPoolForTest(thPool, targetTh, testZeroIdx, usedMcqKeys),
      ...pickFromPoolForTest(vdPool, targetVd, testZeroIdx, usedMcqKeys),
    ];

    if (pickedMcqs.length < 6) {
      pickedMcqs.push(
        ...pickFromPoolForTest(allFallback, 6 - pickedMcqs.length, testZeroIdx, usedMcqKeys)
      );
    }

    const sortedPartI = pickedMcqs
      .slice(0, 6)
      .sort((a, b) => orderRank[a.level] - orderRank[b.level]);

    const partI: MultipleChoiceQuestion[] = sortedPartI.map((q, idx) => ({
      ...q,
      id: `${examId}-p1-${idx + 1}`,
      number: idx + 1,
    }));

    const nb = partI.filter((q) => q.level === 'NB').length;
    const th = partI.filter((q) => q.level === 'TH').length;
    const vd = partI.filter((q) => q.level === 'VD').length;

    const nbScore = Math.round((nb * 1.0 + tfNb * 0.25) * 100) / 100;
    const thScore = Math.round((th * 1.0 + tfTh * 0.25) * 100) / 100;
    const vdScore = Math.round((vd * 1.0 + tfVd * 0.25) * 100) / 100;

    return {
      id: examId,
      code,
      title: `Đề Kiểm Tra Thường Xuyên Số 0${testIdx} – ${chapter.chapterNumber}: ${chapter.chapterTitle} (Lớp ${chapter.grade})`,
      description: `Bài kiểm tra thường xuyên 10 câu (${semester === 'HK1' ? 'Học kì I' : 'Học kì II'}) chỉ sử dụng 100% nội dung chương trình Lớp ${chapter.grade} — ${chapter.chapterNumber} (${chapter.bookTitle}). Tỉ lệ 4:3:3 (Biết ${nbScore.toFixed(1).replace('.', ',')}đ · Hiểu ${thScore.toFixed(1).replace('.', ',')}đ · Vận dụng ${vdScore.toFixed(1).replace('.', ',')}đ): 6 câu TN (6,0đ) + 4 câu Đúng/Sai (4,0đ · mỗi ý 0,25đ).`,
      durationMinutes: 15,
      year: 2026,
      source: `Kiểm tra thường xuyên Lớp ${chapter.grade} · 10 câu · Tỉ lệ 4:3:3 · ${chapter.bookTitle}`,
      partI,
      partII,
      partIIScoringMode: 'linear_025',
      grade: chapter.grade,
      chapterId: chapter.id,
      chapterNumber: chapter.chapterNumber,
      chapterTitle: chapter.chapterTitle,
      bookTitle: chapter.bookTitle,
      semester,
      testIndexInChapter: testIdx,
      domain: chapter.domain,
      domainLabel: getDomainLabel(chapter.domain),
      matrixSummary: {
        nb,
        th,
        vd,
        tfCount: partII.length,
        tfNb,
        tfTh,
        tfVd,
        nbScore,
        thScore,
        vdScore,
      },
    };
  });
}

const builtExams: RegularTestExam[] = [];
const byChapter: Record<string, RegularTestExam[]> = {};
const byGrade: Record<GradeLevel, RegularTestExam[]> = {
  '10': [],
  '11': [],
  '12': [],
};

(['10', '11', '12'] as const).forEach((grade) => {
  const gradeChapters = CHAPTER_REVIEW_DATA.filter(
    (ch) => ch.grade === grade && isAllowedDomainForGrade(grade, ch.domain)
  );
  gradeChapters.forEach((chapter, idx) => {
    const tests = buildChapterRegularTests(chapter, idx);
    byChapter[chapter.id] = tests;
    byGrade[grade].push(...tests);
    builtExams.push(...tests);
  });
});

export const REGULAR_TEST_EXAMS: RegularTestExam[] = builtExams;
export const REGULAR_TEST_EXAMS_BY_GRADE: Record<GradeLevel, RegularTestExam[]> = byGrade;
export const REGULAR_TEST_EXAMS_BY_CHAPTER: Record<string, RegularTestExam[]> = byChapter;

/**
 * Tạo nội dung HTML chuẩn Microsoft Word (.docx) cho 1 đề hoặc trọn bộ Đề Kiểm Tra Thường Xuyên (10 câu · tỉ lệ 4:3:3 · 0,25đ/ý Đúng-Sai)
 */
export function buildRegularTestWordHtml(
  exams: RegularTestExam[],
  docTitle: string,
  includeSolutions: boolean
): string {
  const escapeHtml = (str: string) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const levelLabel = (lv: CognitiveLevel) =>
    lv === 'NB' ? 'Biết' : lv === 'TH' ? 'Hiểu' : 'Vận dụng';

  const bodyHtml = exams
    .map((exam, idx) => {
      const partIHtml = exam.partI
        .map(
          (q) => `
          <div style="margin-bottom:7pt; page-break-inside:avoid;">
            <p style="margin:0 0 2.5pt 0; font-size:11.5pt;">
              <strong>Câu ${q.number}</strong> <span style="color:#0369a1; font-size:10pt;">[${levelLabel(q.level)}]</span>: ${escapeHtml(q.question)}
            </p>
            <table border="0" cellspacing="0" cellpadding="2" style="width:100%; font-size:11pt;">
              <tr>
                <td style="width:50%; vertical-align:top;"><strong>A.</strong> ${escapeHtml(q.options.A)}</td>
                <td style="width:50%; vertical-align:top;"><strong>B.</strong> ${escapeHtml(q.options.B)}</td>
              </tr>
              <tr>
                <td style="width:50%; vertical-align:top;"><strong>C.</strong> ${escapeHtml(q.options.C)}</td>
                <td style="width:50%; vertical-align:top;"><strong>D.</strong> ${escapeHtml(q.options.D)}</td>
              </tr>
            </table>
            ${
              includeSolutions
                ? `<p style="margin:2pt 0 0 6pt; font-size:10pt; color:#065f46;">
                    <em>&rarr; <strong>Đáp án: ${q.correctAnswer}</strong> (1,0 điểm). ${escapeHtml(q.explanation)}</em>
                  </p>`
                : ''
            }
          </div>`
        )
        .join('');

      const partIIHtml = exam.partII
        .map((tf) => {
          const tableHtml = tf.tableData
            ? `<table border="1" cellspacing="0" cellpadding="4" style="width:100%; border-collapse:collapse; border:1px solid #111827; font-size:10.5pt; margin:5pt 0; text-align:center;">
                <thead>
                  <tr style="background-color:#f1f5f9; font-weight:bold;">
                    ${tf.tableData.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${tf.tableData.rows
                    .map(
                      (row) =>
                        `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`
                    )
                    .join('')}
                </tbody>
              </table>`
            : '';

          const stmtsHtml = tf.statements
            .map(
              (st) => `
              <p style="margin:2pt 0 2pt 12pt; font-size:11pt;">
                <strong>${st.subId})</strong> ${escapeHtml(st.text)}
                ${
                  includeSolutions
                    ? `<br/><span style="font-size:10pt; color:#065f46;"><em>&rarr; <strong>${
                        st.isCorrect ? 'ĐÚNG' : 'SAI'
                      }</strong> (${levelLabel(st.level)} · 0,25đ): ${escapeHtml(st.explanation)}</em></span>`
                    : ''
                }
              </p>`
            )
            .join('');

          return `
            <div style="margin-bottom:9pt; page-break-inside:avoid;">
              <p style="margin:0 0 3pt 0; font-size:11.5pt;">
                <strong>Câu ${tf.number}.</strong> ${escapeHtml(tf.scenario)}
              </p>
              ${
                tf.citation
                  ? `<p style="margin:0 0 3pt 0; font-size:9.5pt; color:#475569;"><em>(Nguồn: ${escapeHtml(
                      tf.citation
                    )})</em></p>`
                  : ''
              }
              ${tableHtml}
              ${stmtsHtml}
            </div>`;
        })
        .join('');

      const answerKeyTable = `
        <div style="margin-top:10pt; border-top:1px dashed #64748b; padding-top:8pt; page-break-inside:avoid;">
          <p style="margin:0 0 4pt 0; font-size:11pt; font-weight:bold; text-align:center;">
            BẢNG ĐÁP ÁN CHẤM NHANH — MÃ ĐỀ ${escapeHtml(exam.code)}
          </p>
          <p style="margin:0 0 4pt 0; font-size:10.5pt;">
            <strong>Phần I (6 câu · 1,0 điểm/câu · Tổng 6,0 điểm):</strong>
            ${exam.partI.map((q) => `${q.number}-${q.correctAnswer}`).join(' &nbsp;|&nbsp; ')}
          </p>
          <p style="margin:0; font-size:10.5pt;">
            <strong>Phần II (4 câu · mỗi ý đúng 0,25 điểm · 4 ý = 1,0 điểm/câu · Tổng 4,0 điểm):</strong>
            ${exam.partII
              .map(
                (tf) =>
                  `Câu ${tf.number}: ${tf.statements
                    .map((s) => `${s.subId}-${s.isCorrect ? 'Đ' : 'S'}`)
                    .join(', ')}`
              )
              .join(' &nbsp;|&nbsp; ')}
          </p>
        </div>`;

      return `
        <div style="${idx > 0 ? 'page-break-before:always;' : ''}">
          <table border="0" cellspacing="0" cellpadding="2" style="width:100%; border-bottom:1.5pt solid #111827; margin-bottom:8pt;">
            <tr>
              <td style="width:48%; text-align:center; vertical-align:top; font-size:11pt;">
                <div><strong>TRƯỜNG THPT ....................................</strong></div>
                <div><strong>TỔ CÔNG NGHỆ – NÔNG NGHIỆP</strong></div>
                <div style="font-size:10pt; margin-top:2pt;"><em>(Đề gồm 10 câu · Thang điểm 10)</em></div>
              </td>
              <td style="width:52%; text-align:center; vertical-align:top; font-size:11pt;">
                <div><strong>KIỂM TRA THƯỜNG XUYÊN (${exam.durationMinutes} PHÚT)</strong></div>
                <div><strong>Môn: Công nghệ Lớp ${exam.grade} (${escapeHtml(exam.domainLabel)})</strong></div>
                <div style="font-size:10.5pt;"><em>${escapeHtml(exam.chapterNumber)}: ${escapeHtml(
        exam.chapterTitle
      )} · ${exam.semester === 'HK1' ? 'Học kì I' : 'Học kì II'}</em></div>
                <div style="margin-top:2pt;"><strong>MÃ ĐỀ: ${escapeHtml(exam.code)}</strong></div>
              </td>
            </tr>
          </table>

          <table border="1" cellspacing="0" cellpadding="4" style="width:100%; border-collapse:collapse; border:1px solid #334155; font-size:10.5pt; margin-bottom:8pt;">
            <tr>
              <td style="width:55%;"><strong>Họ và tên học sinh:</strong> ......................................................</td>
              <td style="width:20%;"><strong>Lớp:</strong> ..............</td>
              <td style="width:25%;"><strong>Điểm:</strong> ..............</td>
            </tr>
          </table>

          <p style="margin:0 0 6pt 0; font-size:10pt; color:#334155;">
            <em>Ma trận tỉ lệ 4:3:3 (Biết ${exam.matrixSummary.nbScore.toFixed(1).replace('.', ',')}đ [40%] · Hiểu ${exam.matrixSummary.thScore.toFixed(1).replace('.', ',')}đ [30%] · Vận dụng ${exam.matrixSummary.vdScore.toFixed(1).replace('.', ',')}đ [30%]): Phần I gồm 6 câu trắc nghiệm (${exam.matrixSummary.nb} Biết · ${exam.matrixSummary.th} Hiểu · ${exam.matrixSummary.vd} Vận dụng = 6,0 điểm) + Phần II gồm 4 câu Đúng/Sai (${exam.matrixSummary.tfNb} ý Biết · ${exam.matrixSummary.tfTh} ý Hiểu · ${exam.matrixSummary.tfVd} ý Vận dụng · mỗi ý đúng 0,25 điểm = 4,0 điểm).</em>
          </p>

          <p style="margin:6pt 0 4pt 0; font-size:11.5pt; font-weight:bold;">
            PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (6,0 điểm — 1,0 điểm/câu).
            <span style="font-weight:normal; font-style:italic;"> Thí sinh trả lời từ câu 1 đến câu ${exam.partI.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.</span>
          </p>
          ${partIHtml}

          <p style="margin:8pt 0 4pt 0; font-size:11.5pt; font-weight:bold;">
            PHẦN II. Câu trắc nghiệm đúng sai (4,0 điểm — mỗi ý đúng 0,25 điểm).
            <span style="font-weight:normal; font-style:italic;"> Thí sinh trả lời từ câu 1 đến câu ${exam.partII.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn Đúng hoặc Sai.</span>
          </p>
          ${partIIHtml}

          ${answerKeyTable}
        </div>`;
    })
    .join('');

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(docTitle)}</title>
      </head>
      <body style="font-family:'Times New Roman', serif; font-size:12pt; line-height:1.35; color:#111827;">
        ${bodyHtml}
      </body>
    </html>
  `;
}
