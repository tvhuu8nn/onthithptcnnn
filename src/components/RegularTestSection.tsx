import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  FileDown,
  FileText,
  FolderUp,
  Loader2,
  Lock,
  Play,
  Printer,
  QrCode,
  Sparkles,
  Target,
  Trash2,
  UploadCloud,
  User,
  X,
} from 'lucide-react';
import { ChapterReviewItem } from '../data/chapterReviewData';
import {
  REGULAR_TEST_EXAMS_BY_CHAPTER,
  REGULAR_TEST_EXAMS_BY_GRADE,
  RegularTestExam,
  buildRegularTestWordHtml,
} from '../data/regularTestExams';
import {
  ExternalExamItem,
  convertClipboardHtmlToStructuredText,
  extractAllTablesAndBlocksFromDocument,
  extractStructuredFromDocxFile,
  extractStructuredFromPdfFile,
  parseUserUploadedExamContent,
} from '../data/provincialAndOfficialExams';
import { AuthUser } from '../types/auth';
import { Exam, ExamChartData, ExamTableData, SubjectDomain } from '../types/exam';
import { authService, incrementFreeTrialDownloadCount } from '../services/authService';
import { supabase } from '../supabaseClient';
import { downloadHtmlAsDocx, trackDocumentDownload } from '../utils/examDownloader';
import { TrueFalseScenarioDisplay } from './TrueFalseScenarioDisplay';
import { DocumentTable, RichDocumentContent } from './DocumentTable';
import { DocumentChart } from './DocumentChart';

interface RegularTestSectionProps {
  activeGrade: '10' | '11' | '12';
  bookName: string;
  chapters: ChapterReviewItem[];
  allGradeChapters?: ChapterReviewItem[];
  currentUser?: AuthUser | null;
  canTakeExam?: boolean;
  canDownloadDocuments?: boolean;
  onRequireLogin?: (reason?: string) => void;
  onRequireVipUpgrade?: (reason?: 'default' | 'khbd_trial_blocked') => void;
  onStartExam?: (exam: Exam) => void;
  onAssignQr?: (exam: Exam) => void;
  onPrintExam?: (exam: Exam) => void;
  uploadedExams?: ExternalExamItem[];
  onUploadExamSuccess?: (newExam: ExternalExamItem) => Promise<void> | void;
  onDeleteUploadedExam?: (examId: string) => Promise<void> | void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;

const GRADE_SAMPLE_TEMPLATES: Record<'10' | '11' | '12', string> = {
  '10': `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn
Câu 1: Thành phần nào sau đây của đất trồng giúp giữ nước và các ion chất dinh dưỡng nhờ khả năng hấp phụ?
A. Đá mẹ chưa phong hóa.
*B. Keo đất (keo vô cơ và keo hữu cơ).
C. Không khí trong khe hở đất.
D. Cát thô kích thước lớn.

Câu 2: Biện pháp nào sau đây giúp cải tạo đất chua (pH thấp) hiệu quả trong sản xuất trồng trọt?
*A. Bón vôi kết hợp bổ sung phân hữu cơ hoai mục.
B. Bón tăng cường phân đạm sunfat liên tục.
C. Rửa mặn bằng nước ngọt nhiều lần.
D. Phơi ải đất hoàn toàn không bón phân hữu cơ.

PHẦN II. Câu trắc nghiệm đúng sai
Câu 1: Một hộ nông dân trồng rau ăn lá ứng dụng hệ thống tưới nhỏ giọt kết hợp bón phân hòa tan trong nhà màng tại Đà Lạt.
*a) Hệ thống tưới nhỏ giọt giúp tiết kiệm nước và phân bón, hạn chế rửa trôi dinh dưỡng. (Đúng)
b) Trồng rau trong nhà màng không cần kiểm soát nhiệt độ và độ ẩm không khí. (Sai)
*c) Sử dụng giá thể sạch (xơ dừa, trấu hun đã xử lí) giúp hạn chế sâu bệnh truyền qua đất. (Đúng)
d) Có thể thu hoạch rau ngay sau khi phun thuốc bảo vệ thực vật hóa học mà không cần thời gian cách li. (Sai)`,

  '11': `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn
Câu 1: Giống vật nuôi có vai trò quyết định đến yếu tố nào sau đây trong sản xuất chăn nuôi?
*A. Năng suất và chất lượng sản phẩm chăn nuôi.
B. Thiết kế hệ thống thoát nước chuồng trại.
C. Diện tích đất trồng cây lương thực.
D. Tốc độ gió tự nhiên trong khu vực.

Câu 2: Công nghệ sinh học nào sau đây giúp nhân nhanh số lượng cá thể từ những con cái có tiềm năng di truyền cao trong chăn nuôi bò sữa?
A. Ủ chua thức ăn xanh.
*B. Công nghệ cấy truyền phôi.
C. Bón vôi khử trùng nền chuồng.
D. Chiếu sáng nhân tạo bằng đèn LED.

PHẦN II. Câu trắc nghiệm đúng sai
Câu 1: Một trang trại chăn nuôi lợn thịt quy mô công nghiệp áp dụng mô hình chuồng kín có hệ thống làm mát bằng tấm Cooling Pad và hầm Biogas xử lí chất thải.
*a) Chuồng kín kết hợp Cooling Pad giúp ổn định tiểu khí hậu, giảm stress nhiệt cho đàn lợn. (Đúng)
b) Chất thải chăn nuôi có thể xả trực tiếp ra mương thoát nước công cộng mà không cần xử lí. (Sai)
*c) Hầm Biogas giúp xử lí phân thải yếm khí, giảm mùi hôi và tạo khí sinh học làm nhiên liệu. (Đúng)
d) Khi áp dụng chuồng kín thì không cần tiêm phòng vaccine định kì cho đàn vật nuôi. (Sai)`,

  '12': `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn
Câu 1: Chức năng quan trọng nhất của rừng phòng hộ đầu nguồn là gì?
A. Khai thác trắng gỗ lớn phục vụ công nghiệp giấy.
*B. Điều tiết nguồn nước, hạn chế lũ lụt và chống xói mòn đất.
C. Chuyển đổi sang nuôi tôm thâm canh nước mặn.
D. Xây dựng khu đô thị sinh thái quy mô lớn.

Câu 2: Trong nuôi trồng thủy sản theo tiêu chuẩn VietGAP, biện pháp nào giúp ổn định chất lượng nước và giảm khí độc NH3, H2S ở đáy ao?
A. Sử dụng kháng sinh liều cao hằng tuần.
B. Xả thẳng bùn thải đáy ao ra sông rạch tự nhiên.
*C. Dùng chế phẩm vi sinh định kì kết hợp quạt nước cung cấp oxygen hòa tan.
D. Thả giống với mật độ gấp 3 lần khuyến cáo kĩ thuật.

PHẦN II. Câu trắc nghiệm đúng sai
Câu 1: Một hợp tác xã nuôi tôm thẻ chân trắng áp dụng quy trình 2 giai đoạn có ao lắng, ao xử lí nước thải và kiểm tra chỉ tiêu pH, DO hằng ngày.
*a) Ao lắng giúp loại bỏ phù sa, mầm bệnh và ổn định chất lượng nước trước khi cấp vào ao nuôi. (Đúng)
b) Hàm lượng oxygen hòa tan (DO) trong ao nuôi tôm càng thấp thì tôm càng lớn nhanh. (Sai)
*c) Duy trì pH ổn định trong khoảng 7,5 – 8,5 giúp tôm phát triển khỏe mạnh và lột xác tốt. (Đúng)
d) Không cần ghi chép nhật kí nuôi vì chỉ cần kiểm tra sản lượng lúc thu hoạch. (Sai)`,
};

function formatUploadTime(isoString?: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export const RegularTestSection: React.FC<RegularTestSectionProps> = ({
  activeGrade,
  bookName,
  chapters,
  allGradeChapters,
  currentUser,
  canTakeExam = true,
  canDownloadDocuments = true,
  onRequireLogin,
  onRequireVipUpgrade,
  onStartExam,
  onAssignQr,
  onPrintExam,
  uploadedExams = [],
  onUploadExamSuccess,
  onDeleteUploadedExam,
}) => {
  const [semesterFilter, setSemesterFilter] = useState<'all' | 'HK1' | 'HK2'>('all');
  const [expandedExamId, setExpandedExamId] = useState<string | null>(null);
  const [showAnswersMap, setShowAnswersMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  // User-uploaded Regular Test modal & management states
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCode, setUploadCode] = useState('');
  const [uploadChapterId, setUploadChapterId] = useState<string>('');
  const [uploadSemester, setUploadSemester] = useState<'HK1' | 'HK2'>('HK1');
  const [uploadDuration, setUploadDuration] = useState<number>(15);
  const [uploadRawText, setUploadRawText] = useState('');
  const [uploadStartTime, setUploadStartTime] = useState<string>('');
  const [uploadEndTime, setUploadEndTime] = useState<string>('');
  const [extractedImages, setExtractedImages] = useState<Record<string, string>>({});
  const [extractedTables, setExtractedTables] = useState<Record<string, ExamTableData>>({});
  const [extractedCharts, setExtractedCharts] = useState<Record<string, ExamChartData>>({});
  const [attachedFileName, setAttachedFileName] = useState('');
  const [attachedFileDataUrl, setAttachedFileDataUrl] = useState('');
  const [fileReadSummary, setFileReadSummary] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [uploadSubmitting, setUploadSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [supabaseDocuments, setSupabaseDocuments] = useState<any[]>([]);
  const [selectedRawFile, setSelectedRawFile] = useState<File | null>(null);
  const [examTimings, setExamTimings] = useState<Record<string, { startTime?: string; endTime?: string }>>(() => {
    try {
      const saved = localStorage.getItem('agritech_exam_timings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });
  const [timingModalExam, setTimingModalExam] = useState<any | null>(null);
  const [timingModalStartTime, setTimingModalStartTime] = useState<string>('');
  const [timingModalEndTime, setTimingModalEndTime] = useState<string>('');

  const fetchSupabaseDocuments = async () => {
    try {
      const { data, error } = await supabase.from('documents').select('*');
      if (!error && data) {
        setSupabaseDocuments(data);
      }
    } catch (err) {
      console.error('Error fetching Supabase documents in RegularTestSection:', err);
    }
  };

  useEffect(() => {
    fetchSupabaseDocuments();
  }, [currentUser]);

  const gradeChaptersList = useMemo(
    () => (allGradeChapters && allGradeChapters.length > 0 ? allGradeChapters : chapters).filter((c) => c.grade === activeGrade),
    [allGradeChapters, chapters, activeGrade]
  );

  useEffect(() => {
    setSemesterFilter('all');
    setExpandedExamId(null);
    setUploadChapterId('');
    setUploadSemester('HK1');
    setUploadNotice(null);
    setConfirmDeleteId(null);
  }, [activeGrade]);

  useEffect(() => {
    if (!currentUser) {
      setExpandedExamId(null);
    }
  }, [currentUser]);

  const isAdmin = Boolean(
    currentUser &&
      (currentUser.role === 'admin' || currentUser.username.toLowerCase() === 'admin')
  );
  const isTeacher = Boolean(currentUser && (currentUser.role === 'teacher' || isAdmin));
  const normalizedCurrentUsername = (currentUser?.username || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();

  const filteredSupabaseRegularTests: ExternalExamItem[] = useMemo(() => {
    const currentU = (currentUser?.username || '').trim().replace(/^@+/, '').toLowerCase();
    let list = supabaseDocuments;
    if (!isAdmin && isTeacher) {
      list = list.filter((doc) => {
        const docU = (doc.uploader_username || '').trim().replace(/^@+/, '').toLowerCase();
        return docU && docU === currentU;
      });
    } else if (!isAdmin && !isTeacher) {
      list = [];
    }
    return list.map((doc, idx) => ({
      id: `supareg_${doc.id || idx}_${doc.file_path}`,
      code: `TX${activeGrade}S${doc.id || idx}`,
      title: doc.title || `Đề KTTX Lớp ${activeGrade}`,
      description: `Đề kiểm tra do ${doc.uploader_name || doc.uploader_username} đăng tải lên hệ thống Supabase Storage.`,
      durationMinutes: 15,
      partI: [],
      partII: [],
      category: 'regular_test',
      grade: activeGrade,
      provinceOrSource: bookName,
      schoolOrRound: `Kiểm tra thường xuyên Lớp ${activeGrade}`,
      examYear: 2026,
      uploadedBy: doc.uploader_username,
      uploadedByFullName: doc.uploader_name,
      uploadedAt: doc.created_at || new Date().toISOString(),
      isUserUploaded: true,
      attachedFileName: doc.file_path ? doc.file_path.split('/').pop()?.replace(/^\d+_/, '') : 'Tai_lieu.doc',
      hasAttachedOriginalFile: true,
      supabaseFilePath: doc.file_path,
      startTime: doc.start_time,
      endTime: doc.end_time,
    }));
  }, [supabaseDocuments, activeGrade, currentUser, isAdmin, isTeacher, bookName]);

  const allGradeTests = REGULAR_TEST_EXAMS_BY_GRADE[activeGrade] || [];

  // Đề Kiểm tra thường xuyên do người dùng tải lên cho đúng khối lớp hiện tại
  const allUploadedRegularTestsForGrade = useMemo(() => {
    const localUploaded = [...uploadedExams]
      .filter((e) => {
        if (e.category !== 'regular_test') return false;
        if (e.grade && e.grade !== activeGrade) return false;
        if (!e.grade && activeGrade !== '12') return false;
        if (e.isUserUploaded) {
          const ownerKey = (e.uploadedBy || '').trim().replace(/^@+/, '').toLowerCase();
          if (ownerKey !== 'admin') {
            if (isAdmin) return true;
            return Boolean(
              normalizedCurrentUsername &&
                ownerKey &&
                ownerKey !== 'guest' &&
                ownerKey === normalizedCurrentUsername
            );
          }
        }
        return true;
      });
    const merged = [...filteredSupabaseRegularTests, ...localUploaded];
    return merged.sort((a, b) => (Date.parse(b.uploadedAt || '') || 0) - (Date.parse(a.uploadedAt || '') || 0));
  }, [uploadedExams, filteredSupabaseRegularTests, activeGrade, isAdmin, normalizedCurrentUsername]);

  const visibleUploadedRegularTests = useMemo(() => {
    return allUploadedRegularTestsForGrade.filter((t) =>
      semesterFilter === 'all' ? true : (t.semester || 'HK1') === semesterFilter
    );
  }, [allUploadedRegularTestsForGrade, semesterFilter]);

  const chapterGroups = useMemo(() => {
    return chapters
      .filter((chapter) => chapter.grade === activeGrade)
      .map((chapter) => {
        const tests = (REGULAR_TEST_EXAMS_BY_CHAPTER[chapter.id] || []).filter(
          (t) =>
            t.grade === activeGrade &&
            (semesterFilter === 'all' ? true : t.semester === semesterFilter)
        );
        return { chapter, tests };
      })
      .filter((g) => g.tests.length > 0);
  }, [chapters, activeGrade, semesterFilter]);

  const totalVisibleTests = useMemo(
    () =>
      chapterGroups.reduce((sum, g) => sum + g.tests.length, 0) +
      visibleUploadedRegularTests.length,
    [chapterGroups, visibleUploadedRegularTests]
  );

  const trackCategory: 'de_lop_10' | 'de_lop_11' | 'de_lop_12' =
    activeGrade === '10' ? 'de_lop_10' : activeGrade === '11' ? 'de_lop_11' : 'de_lop_12';

  const liveParsePreview = useMemo(() => {
    const parsed = parseUserUploadedExamContent(
      uploadRawText,
      {
        code: uploadCode.trim() || `TX${activeGrade}U01`,
        title: uploadTitle.trim() || `Đề KTTX Lớp ${activeGrade}`,
      },
      extractedImages,
      extractedTables,
      extractedCharts
    );
    if (
      parsed.parsedCountI === 0 &&
      parsed.parsedCountII === 0 &&
      parsed.parsedCountIII === 0 &&
      uploadRawText.trim()
    ) {
      const blocks = extractAllTablesAndBlocksFromDocument(
        uploadRawText,
        extractedTables,
        extractedImages,
        extractedCharts
      );
      return {
        ...parsed,
        tableCount: Math.max(parsed.tableCount, blocks.filter((b) => b.type === 'table').length),
        chartCount: Math.max(parsed.chartCount, blocks.filter((b) => b.type === 'chart').length),
        imageCount: Math.max(parsed.imageCount, blocks.filter((b) => b.type === 'image').length),
      };
    }
    return parsed;
  }, [
    uploadRawText,
    uploadCode,
    uploadTitle,
    activeGrade,
    extractedImages,
    extractedTables,
    extractedCharts,
  ]);

  const resetUploadForm = () => {
    setUploadTitle('');
    setUploadCode('');
    setUploadChapterId('');
    setUploadSemester('HK1');
    setUploadDuration(15);
    setUploadRawText('');
    setUploadStartTime('');
    setUploadEndTime('');
    setExtractedImages({});
    setExtractedTables({});
    setExtractedCharts({});
    setAttachedFileName('');
    setAttachedFileDataUrl('');
    setFileReadSummary(null);
    setIsReadingFile(false);
    setUploadError(null);
  };

  const handleOpenUploadModal = () => {
    setUploadError(null);
    setUploadNotice(null);
    if (!currentUser) {
      const msg =
        'Vui lòng đăng nhập tài khoản Giáo viên để tải đề Kiểm tra thường xuyên lên hệ thống!';
      if (onRequireLogin) {
        onRequireLogin(msg);
      } else {
        setUploadNotice(msg);
      }
      return;
    }
    if (!isTeacher) {
      setUploadNotice(
        'Chỉ tài khoản Giáo viên mới được tải đề Kiểm tra thường xuyên lên hệ thống! Tài khoản Học sinh chỉ được làm bài và ôn tập.'
      );
      return;
    }
    setIsUploadModalOpen(true);
  };

  const handleChapterSelectChange = (chapterId: string) => {
    setUploadChapterId(chapterId);
    const chIdx = gradeChaptersList.findIndex((c) => c.id === chapterId);
    if (chIdx >= 0) {
      const ch = gradeChaptersList[chIdx];
      if (activeGrade === '10') setUploadSemester(chIdx < 4 ? 'HK1' : 'HK2');
      else if (activeGrade === '11') setUploadSemester(chIdx < 3 ? 'HK1' : 'HK2');
      else setUploadSemester(ch.domain === 'forestry' ? 'HK1' : 'HK2');
    }
  };

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_.-]/g, '_')
    .replace(/_+/g, '_');
}

  const handleFileUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setFileReadSummary(null);

    if (file.size > 25 * 1024 * 1024) {
      setUploadError('Tệp tải lên quá lớn (vui lòng chọn tệp dưới 25MB).');
      return;
    }

    setAttachedFileName(file.name);
    setSelectedRawFile(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (!uploadTitle.trim() && cleanName) {
      setUploadTitle(cleanName);
    }
    setFileReadSummary('Đã chọn tệp gốc. Sẵn sàng tải lên Supabase Storage.');

    try {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      setAttachedFileDataUrl(dataUrl);

      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || lowerName.endsWith('.json')) {
        const textContent = await file.text();
        setUploadRawText(textContent);
      } else if (lowerName.endsWith('.doc')) {
        const extracted = await extractStructuredFromDocxFile(file, dataUrl);
        setExtractedImages(extracted.images || {});
        setExtractedTables(extracted.tables || {});
        setExtractedCharts(extracted.charts || {});
        if (extracted.text.trim()) {
          setUploadRawText(extracted.text);
        }
      } else if (lowerName.endsWith('.pdf')) {
        const extracted = await extractStructuredFromPdfFile(dataUrl);
        setExtractedImages(extracted.images || {});
        setExtractedTables(extracted.tables || {});
        setExtractedCharts(extracted.charts || {});
        if (extracted.text.trim()) {
          setUploadRawText(extracted.text);
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitUploadRegularTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (!currentUser || !isTeacher) {
      setUploadError('Chỉ tài khoản Giáo viên mới được tải đề Kiểm tra thường xuyên lên hệ thống!');
      return;
    }

    if (!selectedRawFile && !uploadRawText.trim() && !uploadTitle.trim()) {
      setUploadError('Vui lòng chọn tệp gốc hoặc nhập tên đề Kiểm tra thường xuyên.');
      return;
    }

    if (!uploadStartTime || !uploadEndTime) {
      setUploadError('Vui lòng chọn đầy đủ thời gian giao đề và thời gian kết thúc trước khi đăng đề!');
      return;
    }

    if (new Date(uploadEndTime).getTime() <= new Date(uploadStartTime).getTime()) {
      setUploadError('Thời gian kết thúc phải diễn ra sau thời gian giao đề.');
      return;
    }

    const cleanTitle = uploadTitle.trim() || (selectedRawFile ? selectedRawFile.name.replace(/\.[^/.]+$/, '') : `Đề KTTX Lớp ${activeGrade}`);

    setUploadSubmitting(true);
    try {
      let filePath = '';
      if (selectedRawFile) {
        const usernameKey = currentUser.username || currentUser.email || 'user';
        const safeFileName = sanitizeFileName(selectedRawFile.name);
        const filePath = `${usernameKey}/${Date.now()}_${safeFileName}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('tailieu')
          .upload(filePath, selectedRawFile, { upsert: true });

        if (uploadError) {
          alert('LỖI UPLOAD STORAGE: ' + uploadError.message);
          setUploadSubmitting(false);
          return;
        }

        if (uploadData) {
          const { error: insertError } = await supabase.from('documents').insert({
            uploader_username: currentUser.username,
            uploader_name: currentUser.fullName || currentUser.username,
            title: cleanTitle,
            file_path: uploadData.path,
            category: 'regular_test',
            grade: activeGrade,
            start_time: uploadStartTime || null,
            end_time: uploadEndTime || null,
          });

          if (insertError) {
            alert('Lỗi Supabase Database: ' + insertError.message);
            setUploadSubmitting(false);
            return;
          }

          alert('Đã lưu tệp gốc lên Storage tailieu và bảng documents thành công!');
        }
      }
      setUploadNotice(`Đã tải đề Kiểm tra thường xuyên "${cleanTitle}" lên Supabase thành công!`);
      setIsUploadModalOpen(false);
      resetUploadForm();
      await fetchSupabaseDocuments();
      if (onUploadExamSuccess) {
        const generatedCode = uploadCode.trim().toUpperCase() || `TX${activeGrade}U${String(Date.now()).slice(-3)}`;
        await onUploadExamSuccess({
          id: `kttx-user-${activeGrade}-${generatedCode.toLowerCase()}-${Date.now()}`,
          code: generatedCode,
          title: cleanTitle,
          description: `Đề Kiểm tra thường xuyên Lớp ${activeGrade} — Do ${currentUser.fullName || currentUser.username} tải lên.`,
          durationMinutes: Math.max(5, Math.min(60, Number(uploadDuration) || 15)),
          partI: [],
          partII: [],
          category: 'regular_test',
          grade: activeGrade,
          provinceOrSource: bookName,
          schoolOrRound: `Kiểm tra thường xuyên Lớp ${activeGrade}`,
          examYear: 2026,
          uploadedBy: currentUser.username,
          uploadedByFullName: currentUser.fullName || currentUser.username,
          uploadedAt: new Date().toISOString(),
          isUserUploaded: true,
          supabaseFilePath: filePath,
          attachedFileName: selectedRawFile ? selectedRawFile.name : undefined,
          hasAttachedOriginalFile: true,
          startTime: uploadStartTime || undefined,
          endTime: uploadEndTime || undefined,
        });
      }
    } catch (err: any) {
      const msg = err?.message || 'Có lỗi xảy ra khi tải đề lên Supabase.';
      setUploadError(msg);
      if (!msg.includes('Lỗi Supabase')) {
        alert('Lỗi Supabase: ' + msg);
      }
    } finally {
      setUploadSubmitting(false);
    }
  };

  const handleDeleteUploadedRegularTest = async (exam: ExternalExamItem) => {
    setDeletingId(exam.id);
    try {
      if ((exam as any).supabaseFilePath) {
        const docId = (exam.id as string).split('_')[1];
        if (docId && !isNaN(Number(docId))) {
          await supabase.from('documents').delete().eq('id', docId);
        }
        await supabase.storage.from('tailieu').remove([(exam as any).supabaseFilePath]);
        await fetchSupabaseDocuments();
        setConfirmDeleteId(null);
        setUploadNotice(`Đã xóa đề Kiểm tra thường xuyên "${exam.title}" khỏi hệ thống.`);
        setDeletingId(null);
        return;
      }
      if (onDeleteUploadedExam) {
        await onDeleteUploadedExam(exam.id);
      }
      setConfirmDeleteId(null);
      setUploadNotice(`Đã xóa đề Kiểm tra thường xuyên "${exam.title}" khỏi hệ thống.`);
    } catch (err: any) {
      setConfirmDeleteId(null);
      setUploadNotice(
        err?.message || 'Bạn không có quyền xóa đề này! Chỉ Admin hoặc người đã đăng mới được xóa.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const ensureDownloadPermission = (loginMsg: string): boolean => {
    if (!currentUser) {
      onRequireLogin?.(loginMsg);
      return false;
    }
    if (!canDownloadDocuments) {
      onRequireVipUpgrade?.('default');
      return false;
    }
    return true;
  };

  const handleDownloadUploadedRegularTest = async (exam: ExternalExamItem) => {
    if (
      !ensureDownloadPermission(
        'Vui lòng đăng nhập tài khoản để tải đề Kiểm tra thường xuyên về máy!'
      )
    ) {
      return;
    }
    if ((exam as any).supabaseFilePath) {
      try {
        const { data, error } = await supabase.storage
          .from('tailieu')
          .createSignedUrl((exam as any).supabaseFilePath, 60);
        if (error || !data?.signedUrl) {
          alert('Lỗi: ' + (error?.message || 'Không thể tạo signed URL từ Supabase'));
          return;
        }
        if (currentUser?.username) incrementFreeTrialDownloadCount(currentUser.username);
        
        const fileRes = await fetch(data.signedUrl);
        if (!fileRes.ok) throw new Error('Không thể tải tệp từ Supabase storage');
        const blob = await fileRes.blob();
        const url = URL.createObjectURL(blob);
        const rawName = exam.attachedFileName || 'tailieu.docx';
        const fileName = rawName.replace(/\.doc$/i, '.docx');
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 2500);

        setDownloadedId(exam.id);
        setTimeout(() => setDownloadedId(null), 2200);
        return;
      } catch (err: any) {
        alert('Lỗi: ' + (err?.message || 'Lỗi tải tệp từ Supabase'));
        return;
      }
    }
    if (exam.attachedFileDataUrl && exam.attachedFileName) {
      if (currentUser?.username) incrementFreeTrialDownloadCount(currentUser.username);
      const a = document.createElement('a');
      a.href = exam.attachedFileDataUrl;
      a.download = exam.attachedFileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setDownloadedId(exam.id);
      setTimeout(() => setDownloadedId(null), 2200);
      return;
    }
    if (exam.isUserUploaded && (exam.hasAttachedOriginalFile || exam.attachedFileName)) {
      try {
        const res = await fetch(`/api/uploaded-exams/${encodeURIComponent(exam.id)}/file`, {
          headers: authService.getAuthHeaders(),
        });
        if (res.ok) {
          if (currentUser?.username) incrementFreeTrialDownloadCount(currentUser.username);
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = exam.attachedFileName || `${exam.code}.doc`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(url), 2500);
          setDownloadedId(exam.id);
          setTimeout(() => setDownloadedId(null), 2200);
          return;
        }
      } catch {
        // fallback below
      }
    }
    if (onPrintExam) {
      onPrintExam(exam);
    } else if (exam.rawDocumentText) {
      if (currentUser?.username) incrementFreeTrialDownloadCount(currentUser.username);
      const blob = new Blob([exam.rawDocumentText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = exam.attachedFileName || `${exam.code}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2500);
    }
  };

  const handleDownloadExams = (
    exams: RegularTestExam[],
    includeSolutions: boolean,
    fileName: string,
    docTitle: string,
    keyId: string
  ) => {
    if (
      !ensureDownloadPermission(
        'Vui lòng đăng nhập tài khoản để tải đề Kiểm tra thường xuyên 15 phút (.doc)!'
      )
    ) {
      return;
    }
    const html = buildRegularTestWordHtml(exams, docTitle, includeSolutions);
    downloadHtmlAsDocx(html, fileName);
    trackDocumentDownload({
      fileName,
      documentTitle: docTitle,
      category: trackCategory,
      categoryLabel: `Kiểm Tra Thường Xuyên 15 Phút (Lớp ${activeGrade})`,
      modeLabel: includeSolutions
        ? 'Đề KTTX 15 phút + Đáp án chi tiết (.doc)'
        : 'Đề KTTX 15 phút Học sinh (.doc)',
    });
    setDownloadedId(keyId);
    setTimeout(() => setDownloadedId(null), 2500);
  };

  const handleCopyExamText = (exam: RegularTestExam) => {
    if (!currentUser) {
      onRequireLogin?.(
        'Vui lòng đăng nhập tài khoản để xem hoặc sao chép nội dung đề Kiểm tra thường xuyên!'
      );
      return;
    }
    const lines = [
      `${exam.title} — Mã đề: ${exam.code} (10 câu · Thời gian: ${exam.durationMinutes} phút)`,
      `Ma trận tỉ lệ 4:3:3 (Biết ${exam.matrixSummary.nbScore.toFixed(1).replace('.', ',')}đ · Hiểu ${exam.matrixSummary.thScore.toFixed(1).replace('.', ',')}đ · Vận dụng ${exam.matrixSummary.vdScore.toFixed(1).replace('.', ',')}đ)`,
      `Cấu trúc: 8 câu Trắc nghiệm (8,0đ · 1,0đ/câu) + 2 câu Đúng/Sai (2,0đ · mỗi ý 0,25đ) = 10,0 điểm`,
      `============================================================`,
      `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn (8 câu · 8,0 điểm — 1,0 điểm/câu)`,
      ...exam.partI.flatMap((q) => [
        `Câu ${q.number} [${q.level}]: ${q.question}`,
        `  A. ${q.options.A}`,
        `  B. ${q.options.B}`,
        `  C. ${q.options.C}`,
        `  D. ${q.options.D}`,
        `  -> Đáp án: ${q.correctAnswer} (${q.explanation})`,
      ]),
      ``,
      `PHẦN II. Câu trắc nghiệm đúng sai (2 câu · 2,0 điểm — mỗi ý đúng 0,25 điểm)`,
      ...exam.partII.flatMap((tf) => [
        `Câu ${tf.number}: ${tf.scenario}`,
        ...tf.statements.map(
          (st) =>
            `  ${st.subId}) ${st.text} -> ${st.isCorrect ? 'ĐÚNG' : 'SAI'} (${st.explanation})`
        ),
      ]),
    ];
    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopiedId(exam.id);
      setTimeout(() => setCopiedId(null), 2200);
    });
  };

  const handleToggleExpandExam = (examId: string) => {
    if (!currentUser) {
      onRequireLogin?.(
        'Vui lòng đăng nhập tài khoản để xem nội dung đề Kiểm tra thường xuyên!'
      );
      return;
    }
    setExpandedExamId((prev) => (prev === examId ? null : examId));
  };

  const handleAssignQrClick = (exam: Exam) => {
    if (!currentUser) {
      onRequireLogin?.(
        'Vui lòng đăng nhập tài khoản để tạo Mã QR giao đề Kiểm tra thường xuyên!'
      );
      return;
    }
    onAssignQr?.(exam);
  };

  const handleStartTestClick = (exam: Exam) => {
    if (!currentUser) {
      onRequireLogin?.(
        'Vui lòng đăng nhập tài khoản để làm bài Kiểm tra thường xuyên trực tuyến!'
      );
      return;
    }
    if (!canTakeExam) {
      onRequireVipUpgrade?.('default');
      return;
    }
    onStartExam?.(exam);
  };

  const isGuest = !currentUser;

  const gradeTheme =
    activeGrade === '10'
      ? {
          border: 'border-rose-200',
          headerBg: 'from-rose-950 via-rose-900 to-orange-950',
          accentBadge: 'bg-rose-50 text-rose-800 border-rose-200',
          btnPrimary: 'bg-rose-700 hover:bg-rose-800 text-white',
        }
      : activeGrade === '11'
      ? {
          border: 'border-amber-200',
          headerBg: 'from-amber-950 via-orange-900 to-rose-950',
          accentBadge: 'bg-amber-50 text-amber-900 border-amber-200',
          btnPrimary: 'bg-amber-700 hover:bg-amber-800 text-white',
        }
      : {
          border: 'border-sky-200',
          headerBg: 'from-sky-950 via-indigo-950 to-rose-950',
          accentBadge: 'bg-sky-50 text-sky-900 border-sky-200',
          btnPrimary: 'bg-sky-700 hover:bg-sky-800 text-white',
        };

  const hk1TotalCount =
    allGradeTests.filter((t) => t.semester === 'HK1').length +
    allUploadedRegularTestsForGrade.filter((t) => (t.semester || 'HK1') === 'HK1').length;
  const hk2TotalCount =
    allGradeTests.filter((t) => t.semester === 'HK2').length +
    allUploadedRegularTestsForGrade.filter((t) => t.semester === 'HK2').length;

  return (
    <div className="space-y-5">
      {/* Top Overview & Batch Export + Upload CTA Card */}
      <div className={`bg-white rounded-2xl border ${gradeTheme.border} p-5 sm:p-6 shadow-2xs space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold">
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Kiểm tra thường xuyên · 10 câu</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                <Target className="w-3.5 h-3.5" />
                <span>Tỉ lệ 4:3:3 (Biết : Hiểu : Vận dụng)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold">
                <Clock className="w-3.5 h-3.5 text-slate-600" />
                <span>TN: 1đ/câu (tối đa 8đ/8 câu) · Đ/S: 0,25đ/ý nhỏ</span>
              </span>
            </div>

            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Ngân Hàng Đề Kiểm Tra Thường Xuyên (8 Câu TN + 2 Câu Đ/S) — {bookName} (Lớp {activeGrade})
            </h2>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-4xl">
              Gồm <strong>{allGradeTests.length} đề kiểm tra thường xuyên (5 đề/chương)</strong> chỉ sử dụng{' '}
              <strong>100% nội dung chương trình SGK Công nghệ Lớp {activeGrade} ({bookName})</strong>, mỗi đề chấm theo công thức:{' '}
              <strong>trắc nghiệm 1,0đ/câu (tối đa 8,0đ/8 câu) + Đúng/Sai mỗi ý nhỏ 0,25đ/ý (= 2,0đ) = 10,0 điểm</strong>. Hỗ trợ{' '}
              <strong>tải đề cá nhân lên (.doc / .pdf / dán trực tiếp)</strong>, <strong>làm bài trực tuyến</strong>,{' '}
              <strong>giao Mã QR chấm tự động</strong> và <strong>tải Word (.doc)</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenUploadModal}
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              title={`Tải đề Kiểm tra thường xuyên Lớp ${activeGrade} của bạn lên hệ thống (.doc, .pdf, .txt hoặc dán trực tiếp)`}
            >
              <UploadCloud className="w-4 h-4" />
              <span>Tải đề lên</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleDownloadExams(
                  allGradeTests,
                  true,
                  `Tron_Bo_KTTX_15Phut_Lop_${activeGrade}_Co_Dap_An.doc`,
                  `TRỌN BỘ ${allGradeTests.length} ĐỀ KIỂM TRA THƯỜNG XUYÊN 15 PHÚT LỚP ${activeGrade} (CÓ ĐÁP ÁN)`,
                  `all-full-${activeGrade}`
                )
              }
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer ${gradeTheme.btnPrimary}`}
            >
              {downloadedId === `all-full-${activeGrade}` ? (
                <>
                  <Check className="w-4 h-4 text-emerald-200" />
                  <span>Đã tải trọn bộ (.doc)</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4" />
                  <span>Tải trọn bộ {allGradeTests.length} đề (.doc)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                handleDownloadExams(
                  allGradeTests,
                  false,
                  `Tron_Bo_KTTX_15Phut_Lop_${activeGrade}_De_HS.doc`,
                  `TRỌN BỘ ${allGradeTests.length} ĐỀ KIỂM TRA THƯỜNG XUYÊN 15 PHÚT LỚP ${activeGrade} (ĐỀ HỌC SINH)`,
                  `all-student-${activeGrade}`
                )
              }
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {downloadedId === `all-student-${activeGrade}` ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Đã tải bộ đề HS</span>
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span>Tải bộ đề HS (.doc)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Guest Login Required Banner */}
        {isGuest && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5">
              <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Yêu cầu đăng nhập:</strong> Vui lòng đăng nhập tài khoản để xem nội dung chi tiết đề Kiểm tra thường xuyên, làm bài trực tuyến, tạo Mã QR hoặc tải file Word (.doc).
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onRequireLogin?.(
                  'Vui lòng đăng nhập tài khoản để xem nội dung đề Kiểm tra thường xuyên!'
                )
              }
              className="px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white shrink-0 cursor-pointer self-start sm:self-center"
            >
              Đăng nhập để xem đề
            </button>
          </div>
        )}

        {/* Upload / Permission Notice Banner */}
        {uploadNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="font-medium">{uploadNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setUploadNotice(null)}
              className="p-1 rounded hover:bg-emerald-100 text-emerald-700 cursor-pointer shrink-0"
              aria-label="Đóng thông báo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Semester Filter + Summary */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-600 mr-1">Lọc theo học kì:</span>
            {(
              [
                {
                  id: 'all',
                  label: `Cả năm (${allGradeTests.length + allUploadedRegularTestsForGrade.length} đề)`,
                },
                { id: 'HK1', label: `Học kì I (${hk1TotalCount} đề)` },
                { id: 'HK2', label: `Học kì II (${hk2TotalCount} đề)` },
              ] as const
            ).map((sem) => (
              <button
                key={sem.id}
                type="button"
                onClick={() => setSemesterFilter(sem.id)}
                className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                  semesterFilter === sem.id
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-rose-50 hover:border-rose-200'
                }`}
              >
                {sem.label}
              </button>
            ))}
          </div>

          <span className="text-slate-500 font-medium">
            Đang hiển thị <strong className="text-rose-800">{totalVisibleTests} đề KTTX</strong>
            {visibleUploadedRegularTests.length > 0 && (
              <>
                {' '}
                (gồm{' '}
                <strong className="text-emerald-700">
                  {visibleUploadedRegularTests.length} đề tải lên
                </strong>
                )
              </>
            )}{' '}
            thuộc <strong className="text-slate-800">{chapterGroups.length} chương</strong>
          </span>
        </div>
      </div>

      {/* User-Uploaded Regular Tests Showcase (Strictly for activeGrade) */}
      {visibleUploadedRegularTests.length > 0 && (
        <div className="bg-white rounded-2xl border-2 border-emerald-200 shadow-2xs overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-emerald-200 uppercase">
                <span className="px-2 py-0.5 rounded bg-white/15 text-white">
                  Đề Do Giáo Viên Tải Lên
                </span>
                <span>Lớp {activeGrade}</span>
                <span>•</span>
                <span>{visibleUploadedRegularTests.length} đề kiểm tra thường xuyên</span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold mt-0.5 text-white">
                Kho Đề Kiểm Tra Thường Xuyên Tải Lên — {bookName}
              </h3>
            </div>

            <button
              type="button"
              onClick={handleOpenUploadModal}
              className="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Tải thêm đề lên</span>
            </button>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {visibleUploadedRegularTests.map((exam) => {
              const isExpanded = !isGuest && expandedExamId === exam.id;
              const showAnswers = Boolean(showAnswersMap[exam.id]);
              const ownerKey = (exam.uploadedBy || '').trim().replace(/^@+/, '').toLowerCase();
              const canDelete =
                isAdmin ||
                Boolean(
                  normalizedCurrentUsername &&
                    ownerKey &&
                    ownerKey !== 'guest' &&
                    ownerKey === normalizedCurrentUsername
                );
              const totalQuestions =
                exam.partI.length + exam.partII.length + (exam.partIII?.length || 0);

              return (
                <div
                  key={exam.id}
                  className={`rounded-xl border transition-all flex flex-col justify-between ${
                    isExpanded
                      ? 'md:col-span-2 xl:col-span-3 border-emerald-400 bg-emerald-50/20 shadow-xs'
                      : 'border-emerald-200 bg-emerald-50/30 hover:bg-white hover:border-emerald-400'
                  }`}
                >
                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-emerald-800 text-white font-mono text-[11px] font-bold">
                          Mã đề: {exam.code}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-bold">
                          Đề tải lên · {exam.semester === 'HK2' ? 'HK2' : 'HK1'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold">
                          <Clock className="w-3 h-3 text-emerald-700" />
                          {exam.durationMinutes || 15} phút
                        </span>
                      </div>
                      {totalQuestions > 0 && (
                        <span className="text-[11px] font-bold text-emerald-800 bg-white border border-emerald-200 px-2 py-0.5 rounded">
                          {totalQuestions} câu
                        </span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                        {exam.title}
                      </h4>
                      {exam.chapterLabel && (
                        <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                          {exam.chapterLabel}
                        </p>
                      )}
                      <p className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {exam.partI.length > 0 && (
                          <span>Phần I: {exam.partI.length} câu TN (1đ/câu · tối đa 8đ/8 câu)</span>
                        )}
                        {exam.partII.length > 0 && (
                          <span>Phần II: {exam.partII.length} câu Đ/S (0,25đ/ý nhỏ)</span>
                        )}
                        {exam.partIII && exam.partIII.length > 0 && (
                          <span>Phần III: {exam.partIII.length} câu TLN</span>
                        )}
                        {totalQuestions === 0 && exam.attachedFileName && (
                          <span>Tài liệu đính kèm nguyên bản</span>
                        )}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {exam.uploadedByFullName || exam.uploadedBy || 'Giáo viên'}
                        </span>
                        {exam.uploadedAt && <span>{formatUploadTime(exam.uploadedAt)}</span>}
                        {exam.attachedFileName && (
                          <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
                            <FileText className="w-3 h-3" />
                            {exam.attachedFileName}
                          </span>
                        )}
                      </div>
                      {(exam.startTime || exam.endTime) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] mt-1 pt-1 border-t border-slate-100">
                          {exam.startTime && (
                            <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
                              <Clock className="w-3 h-3 text-emerald-600" />
                              <span>Giao đề: {new Date(exam.startTime).toLocaleString('vi-VN')}</span>
                            </span>
                          )}
                          {exam.endTime && (
                            <span className="inline-flex items-center gap-1 text-rose-800 font-semibold">
                              <Clock className="w-3 h-3 text-rose-600" />
                              <span>Kết thúc: {new Date(exam.endTime).toLocaleString('vi-VN')}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/70">
                      {onStartExam && (
                        <button
                          type="button"
                          onClick={() => handleStartTestClick(exam)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          {isGuest || !canTakeExam ? (
                            <Lock className="w-3.5 h-3.5 text-amber-300" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                          <span>Làm bài ({exam.durationMinutes || 15}&apos;)</span>
                        </button>
                      )}

                      {onAssignQr && (
                        <button
                          type="button"
                          onClick={() => handleAssignQrClick(exam)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          {isGuest ? (
                            <Lock className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                          )}
                          <span>Mã QR</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDownloadUploadedRegularTest(exam)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white transition-all flex items-center gap-1.5 cursor-pointer"
                        title="Tải đề hoặc tệp gốc về máy"
                      >
                        {downloadedId === exam.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Đã tải</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5" />
                            <span>{exam.attachedFileName ? 'Tải tệp gốc' : 'Tải / In'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleExpandExam(exam.id)}
                        title={
                          isGuest
                            ? 'Vui lòng đăng nhập tài khoản để xem nội dung đề Kiểm tra thường xuyên'
                            : isExpanded
                            ? 'Thu gọn nội dung đề'
                            : 'Xem nội dung đề Kiểm tra thường xuyên'
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 cursor-pointer ml-auto ${
                          isExpanded
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                        }`}
                      >
                        {isGuest ? (
                          <>
                            <Lock className="w-3.5 h-3.5 text-amber-600" />
                            <span>Xem đề</span>
                          </>
                        ) : isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Thu gọn</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>Xem đề</span>
                          </>
                        )}
                      </button>

                      {canDelete && onDeleteUploadedExam && (
                        confirmDeleteId === exam.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === exam.id}
                              onClick={() => handleDeleteUploadedRegularTest(exam)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-700 hover:bg-rose-800 text-white cursor-pointer disabled:opacity-60"
                            >
                              {deletingId === exam.id ? 'Đang xóa...' : 'Xác nhận xóa'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(exam.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                            title="Xóa đề kiểm tra thường xuyên này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Expanded Preview for Uploaded Regular Test */}
                  {isExpanded && (
                    <div className="border-t border-emerald-200 bg-white p-4 sm:p-5 space-y-5 rounded-b-xl">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                        <div className="flex flex-wrap items-center gap-2">
                          {(exam.partI.length > 0 || exam.partII.length > 0) && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowAnswersMap((prev) => ({
                                  ...prev,
                                  [exam.id]: !prev[exam.id],
                                }))
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                showAnswers
                                  ? 'bg-emerald-700 text-white border-emerald-700'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {showAnswers ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5" />
                                  <span>Ẩn đáp án</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Hiện đáp án</span>
                                </>
                              )}
                            </button>
                          )}

                          {onPrintExam && (
                            <button
                              type="button"
                              onClick={() => onPrintExam(exam)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 flex items-center gap-1.5 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>In / Xuất Word (.doc)</span>
                            </button>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                          100% nội dung gốc người dùng tải lên · Lớp {activeGrade}
                        </span>
                      </div>

                      {exam.partI.length > 0 && (
                        <div className="space-y-3">
                          <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide bg-slate-100 px-3 py-2 rounded-lg border border-slate-200">
                            Phần I. Câu trắc nghiệm nhiều phương án lựa chọn ({exam.partI.length} câu)
                          </h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {exam.partI.map((q) => (
                              <div
                                key={q.id}
                                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs"
                              >
                                <p className="font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                                  <span className="text-emerald-700">Câu {q.number}.</span>{' '}
                                  {q.question}
                                </p>
                                {q.tableData && <DocumentTable tableData={q.tableData} />}
                                {q.chartData && <DocumentChart chartData={q.chartData} />}
                                <div className="grid grid-cols-1 gap-1">
                                  {OPTION_KEYS.map((key) => {
                                    const isCorrect = q.correctAnswer === key;
                                    return (
                                      <div
                                        key={key}
                                        className={`px-2.5 py-1.5 rounded-lg border text-xs leading-snug ${
                                          showAnswers && isCorrect
                                            ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                                            : 'bg-white border-slate-200 text-slate-700'
                                        }`}
                                      >
                                        <strong className="mr-1">{key}.</strong>
                                        {q.options[key]}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {exam.partII.length > 0 && (
                        <div className="space-y-3">
                          <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide bg-slate-100 px-3 py-2 rounded-lg border border-slate-200">
                            Phần II. Câu trắc nghiệm đúng sai ({exam.partII.length} câu)
                          </h5>
                          <div className="space-y-3">
                            {exam.partII.map((tf) => (
                              <div
                                key={tf.id}
                                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3 text-xs"
                              >
                                <div className="font-bold text-slate-900 text-xs sm:text-sm">
                                  Câu {tf.number}.
                                </div>
                                <TrueFalseScenarioDisplay question={tf} />
                                <div className="space-y-1.5">
                                  {tf.statements.map((st) => (
                                    <div
                                      key={st.subId}
                                      className={`p-2.5 rounded-lg border ${
                                        showAnswers
                                          ? st.isCorrect
                                            ? 'bg-emerald-50/70 border-emerald-300'
                                            : 'bg-rose-50/70 border-rose-200'
                                          : 'bg-white border-slate-200'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <p className="text-slate-800 leading-relaxed">
                                          <strong className="mr-1">{st.subId})</strong>
                                          {st.text}
                                        </p>
                                        {showAnswers && (
                                          <span
                                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                              st.isCorrect
                                                ? 'bg-emerald-700 text-white'
                                                : 'bg-rose-700 text-white'
                                            }`}
                                          >
                                            {st.isCorrect ? 'ĐÚNG' : 'SAI'}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {exam.partIII && exam.partIII.length > 0 && (
                        <div className="space-y-2">
                          <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide bg-slate-100 px-3 py-2 rounded-lg border border-slate-200">
                            Phần III. Trả lời ngắn / Tự luận ({exam.partIII.length} câu)
                          </h5>
                          {exam.partIII.map((sa) => (
                            <div
                              key={sa.id}
                              className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 text-xs whitespace-pre-line text-slate-800"
                            >
                              <strong className="text-slate-900">Câu {sa.number}.</strong>{' '}
                              {sa.question}
                            </div>
                          ))}
                        </div>
                      )}

                      {totalQuestions === 0 && exam.rawDocumentText && (
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 text-xs text-slate-800">
                          <RichDocumentContent
                            text={exam.rawDocumentText}
                            tables={exam.rawDocumentTables}
                            images={exam.rawDocumentImages}
                            charts={exam.rawDocumentCharts}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chapter Groups */}
      {chapterGroups.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <FileCheck2 className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700">
            Không tìm thấy đề Kiểm tra thường xuyên khớp với bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => setSemesterFilter('all')}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 cursor-pointer"
          >
            Xem tất cả đề KTTX cả năm
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {chapterGroups.map(({ chapter, tests }) => {
            const semesterLabel = tests[0]?.semester === 'HK1' ? 'Học kì I' : 'Học kì II';
            const chapterDownloadKey = `ch-kttx-${chapter.id}`;

            return (
              <div
                key={chapter.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
              >
                {/* Chapter Header */}
                <div
                  className={`bg-gradient-to-r ${gradeTheme.headerBg} px-5 py-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-amber-200 uppercase">
                      <span className="px-2 py-0.5 rounded bg-white/15 text-white">
                        {semesterLabel}
                      </span>
                      <span>{chapter.chapterNumber}</span>
                      <span>•</span>
                      <span>{chapter.pageRef}</span>
                      <span>•</span>
                      <span>{tests.length} đề KTTX 15 phút</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold mt-0.5 text-white">
                      {chapter.chapterTitle}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadExams(
                        tests,
                        true,
                        `Bo_${tests.length}_De_KTTX_15Phut_${chapter.id.toUpperCase()}_Co_Dap_An.doc`,
                        `BỘ ${tests.length} ĐỀ KIỂM TRA THƯỜNG XUYÊN 15 PHÚT ${chapter.chapterNumber.toUpperCase()}: ${chapter.chapterTitle.toUpperCase()} (LỚP ${activeGrade})`,
                        chapterDownloadKey
                      )
                    }
                    className="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {downloadedId === chapterDownloadKey ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Đã tải {tests.length} đề chương</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Tải cả {tests.length} đề chương (.doc)</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 5 Regular Test Cards per Chapter */}
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {tests.map((exam) => {
                    const isExpanded = !isGuest && expandedExamId === exam.id;
                    const showAnswers = Boolean(showAnswersMap[exam.id]);
                    const fullKey = `${exam.id}-full`;
                    const studentKey = `${exam.id}-student`;

                    return (
                      <div
                        key={exam.id}
                        className={`rounded-xl border transition-all flex flex-col justify-between ${
                          isExpanded
                            ? 'md:col-span-2 xl:col-span-3 border-rose-300 bg-rose-50/30 shadow-xs'
                            : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-rose-300'
                        }`}
                      >
                        <div className="p-4 space-y-3">
                          {/* Top Badges */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                                Mã đề: {exam.code}
                              </span>
                              <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${gradeTheme.accentBadge}`}>
                                Đề KTTX Số 0{exam.testIndexInChapter}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold">
                                <Clock className="w-3 h-3 text-rose-600" />
                                15 phút
                              </span>
                            </div>

                            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                              10 câu · 4:3:3
                            </span>
                          </div>

                          {/* Title & Matrix breakdown */}
                          <div>
                            <h4 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                              Kiểm tra thường xuyên Số 0{exam.testIndexInChapter} – {chapter.chapterNumber}: {chapter.chapterTitle}
                            </h4>
                            <p className="text-xs text-slate-600 mt-1">
                              <strong>Phần I:</strong> 8 câu TN ({exam.matrixSummary.nb} Biết · {exam.matrixSummary.th} Hiểu · {exam.matrixSummary.vd} VD = 8,0đ) &nbsp;·&nbsp;{' '}
                              <strong>Phần II:</strong> 2 câu Đ/S (0,25đ/ý = 2,0đ)
                            </p>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
                            {onStartExam && (
                              <button
                                type="button"
                                onClick={() => handleStartTestClick(exam)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                                title={
                                  isGuest || !canTakeExam
                                    ? 'Vui lòng đăng nhập để làm bài Kiểm tra thường xuyên 15 phút'
                                    : 'Làm bài Kiểm tra thường xuyên 15 phút trực tuyến'
                                }
                              >
                                {isGuest || !canTakeExam ? (
                                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                                <span>Làm bài (15&apos;)</span>
                              </button>
                            )}

                            {onAssignQr && (
                              <button
                                type="button"
                                onClick={() => handleAssignQrClick(exam)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 transition-all flex items-center gap-1.5 cursor-pointer"
                                title={
                                  isGuest
                                    ? 'Cần đăng nhập để tạo mã QR giao đề'
                                    : `Tạo mã QR giao Đề KTTX Số 0${exam.testIndexInChapter} (15 phút)`
                                }
                              >
                                {isGuest ? (
                                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                                ) : (
                                  <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                                )}
                                <span>Mã QR</span>
                              </button>
                            )}

                            {isTeacher && (
                              <button
                                type="button"
                                onClick={() => {
                                  setTimingModalExam(exam);
                                  setTimingModalStartTime(examTimings[exam.id]?.startTime || '');
                                  setTimingModalEndTime(examTimings[exam.id]?.endTime || '');
                                }}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition-all flex items-center gap-1 cursor-pointer"
                                title="Cài đặt thời gian giao đề và thời gian kết thúc"
                              >
                                <Clock className="w-3.5 h-3.5 text-amber-700" />
                                <span>Giờ thi</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadExams(
                                  [exam],
                                  true,
                                  `De_KTTX_15Phut_${exam.code}_Co_Dap_An.doc`,
                                  exam.title,
                                  fullKey
                                )
                              }
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-700 hover:bg-rose-800 text-white transition-all flex items-center gap-1.5 cursor-pointer"
                              title="Tải đề KTTX kèm đáp án & giải thích (.doc)"
                            >
                              {downloadedId === fullKey ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Đã tải</span>
                                </>
                              ) : (
                                <>
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Tải .doc</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleExpandExam(exam.id)}
                              title={
                                isGuest
                                  ? 'Vui lòng đăng nhập tài khoản để xem nội dung đề Kiểm tra thường xuyên'
                                  : isExpanded
                                  ? 'Thu gọn nội dung đề'
                                  : 'Xem nội dung đề Kiểm tra thường xuyên'
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 cursor-pointer ml-auto ${
                                isExpanded
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                              }`}
                            >
                              {isGuest ? (
                                <>
                                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                                  <span>Xem đề</span>
                                </>
                              ) : isExpanded ? (
                                <>
                                  <ChevronUp className="w-3.5 h-3.5" />
                                  <span>Thu gọn</span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>Xem đề</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Expanded Exam Preview */}
                        {isExpanded && (
                          <div className="border-t border-rose-200 bg-white p-4 sm:p-5 space-y-5 rounded-b-xl">
                            {/* Toolbar inside expanded preview */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowAnswersMap((prev) => ({
                                      ...prev,
                                      [exam.id]: !prev[exam.id],
                                    }))
                                  }
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    showAnswers
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  }`}
                                >
                                  {showAnswers ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Ẩn đáp án &amp; giải thích</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Hiện đáp án &amp; giải thích</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDownloadExams(
                                      [exam],
                                      false,
                                      `De_KTTX_15Phut_${exam.code}_De_HS.doc`,
                                      `${exam.title} (Đề Học sinh)`,
                                      studentKey
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 flex items-center gap-1.5 cursor-pointer"
                                >
                                  {downloadedId === studentKey ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Đã tải Đề HS</span>
                                    </>
                                  ) : (
                                    <>
                                      <Printer className="w-3.5 h-3.5" />
                                      <span>Tải Đề HS (.doc)</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCopyExamText(exam)}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1.5 cursor-pointer"
                                >
                                  {copiedId === exam.id ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                      <span className="text-emerald-700">Đã sao chép</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Sao chép đề</span>
                                    </>
                                  )}
                                </button>
                              </div>

                              <span className="text-[11px] text-slate-500 font-medium">
                                <Sparkles className="w-3.5 h-3.5 inline text-amber-500 mr-1" />
                                Chấm điểm tự động chuẩn Bộ GD&amp;ĐT
                              </span>
                            </div>

                            {/* Part I: 8 Multiple Choice Questions */}
                            <div className="space-y-3">
                              <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide bg-slate-100 px-3 py-2 rounded-lg border border-slate-200">
                                Phần I. Câu trắc nghiệm nhiều phương án lựa chọn (8 câu · 8,0 điểm — 1,0 điểm/câu)
                              </h5>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {exam.partI.map((q) => (
                                  <div
                                    key={q.id}
                                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <p className="font-bold text-slate-900 leading-relaxed">
                                        <span className="text-rose-700">Câu {q.number}.</span>{' '}
                                        {q.question}
                                      </p>
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 border ${
                                          q.level === 'NB'
                                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                                            : q.level === 'TH'
                                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                                            : 'bg-purple-50 text-purple-900 border-purple-200'
                                        }`}
                                      >
                                        {q.level}
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-1 gap-1">
                                      {OPTION_KEYS.map((key) => {
                                        const isCorrect = q.correctAnswer === key;
                                        return (
                                          <div
                                            key={key}
                                            className={`px-2.5 py-1.5 rounded-lg border text-xs leading-snug ${
                                              showAnswers && isCorrect
                                                ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                                                : 'bg-white border-slate-200 text-slate-700'
                                            }`}
                                          >
                                            <strong className="mr-1">{key}.</strong>
                                            {q.options[key]}
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {showAnswers && (
                                      <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed flex items-start gap-1.5">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                                        <span>
                                          <strong>Đáp án {q.correctAnswer}:</strong> {q.explanation}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Part II: 2 True/False Questions */}
                            <div className="space-y-3">
                              <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-wide bg-slate-100 px-3 py-2 rounded-lg border border-slate-200">
                                Phần II. Câu trắc nghiệm đúng sai (2 câu · 2,0 điểm — mỗi ý đúng 0,25 điểm)
                              </h5>

                              <div className="space-y-3">
                                {exam.partII.map((tf) => (
                                  <div
                                    key={tf.id}
                                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3 text-xs"
                                  >
                                    <div className="space-y-1.5">
                                      <div className="font-bold text-slate-900 text-xs sm:text-sm">
                                        Câu {tf.number}.
                                      </div>
                                      <TrueFalseScenarioDisplay question={tf} />
                                    </div>

                                    <div className="space-y-1.5">
                                      {tf.statements.map((st) => (
                                        <div
                                          key={st.subId}
                                          className={`p-2.5 rounded-lg border space-y-1 ${
                                            showAnswers
                                              ? st.isCorrect
                                                ? 'bg-emerald-50/70 border-emerald-300'
                                                : 'bg-rose-50/70 border-rose-200'
                                              : 'bg-white border-slate-200'
                                          }`}
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <p className="text-slate-800 leading-relaxed">
                                              <strong className="mr-1">{st.subId})</strong>
                                              {st.text}
                                            </p>
                                            {showAnswers && (
                                              <span
                                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                                  st.isCorrect
                                                    ? 'bg-emerald-700 text-white'
                                                    : 'bg-rose-700 text-white'
                                                }`}
                                              >
                                                {st.isCorrect ? 'ĐÚNG' : 'SAI'}
                                              </span>
                                            )}
                                          </div>
                                          {showAnswers && (
                                            <p className="text-[11px] text-slate-600 italic">
                                              → Giải thích ({st.level}): {st.explanation}
                                            </p>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Regular Test Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 my-8 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 px-6 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <UploadCloud className="w-5 h-5 text-emerald-100" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold">
                    Tải Đề Kiểm Tra Thường Xuyên Lên — Lớp {activeGrade}
                  </h3>
                  <p className="text-xs text-emerald-100">
                    {bookName} · Hỗ trợ tệp Word (.doc), PDF, văn bản (.txt) hoặc dán trực tiếp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsUploadModalOpen(false);
                  setUploadError(null);
                }}
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitUploadRegularTest} className="p-5 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* File Dropzone */}
              <div className="rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <FolderUp className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">
                        Chọn tệp đề Kiểm tra thường xuyên từ máy tính (.doc, .pdf, .doc, .txt)
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        Hệ thống tự động tách câu hỏi Phần I (TN), Phần II (Đúng/Sai), giữ nguyên bảng biểu, hình ảnh và lưu tệp gốc để giao Mã QR / làm bài trực tuyến.
                      </p>
                    </div>
                  </div>
                  <label className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shrink-0 cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-center">
                    {isReadingFile ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang đọc tệp...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>Chọn tệp</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".doc,.doc,.pdf,.txt,.md,.json"
                      onChange={handleFileUploadChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {attachedFileName && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-emerald-200 text-xs">
                    <span className="font-semibold text-emerald-900 truncate flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      {attachedFileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedFileName('');
                        setAttachedFileDataUrl('');
                        setFileReadSummary(null);
                      }}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {fileReadSummary && (
                  <p className="text-[11px] text-emerald-800 font-medium">{fileReadSummary}</p>
                )}
              </div>

              {/* Metadata Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                <div className="sm:col-span-8">
                  <label className="block font-bold text-slate-800 mb-1">
                    Tên đề Kiểm tra thường xuyên <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder={`VD: Đề KTTX 15 phút Chương I – Lớp ${activeGrade}`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900"
                    required
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block font-bold text-slate-800 mb-1">
                    Mã đề (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={uploadCode}
                    onChange={(e) => setUploadCode(e.target.value)}
                    placeholder={`VD: TX${activeGrade}01`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono text-slate-900"
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="block font-bold text-slate-800 mb-1">
                    Gắn theo chương (Lớp {activeGrade})
                  </label>
                  <select
                    value={uploadChapterId}
                    onChange={(e) => handleChapterSelectChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900 bg-white"
                  >
                    <option value="">Tổng hợp chương trình Lớp {activeGrade}</option>
                    {gradeChaptersList.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.chapterNumber}: {ch.chapterTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block font-bold text-slate-800 mb-1">Học kì</label>
                  <select
                    value={uploadSemester}
                    onChange={(e) => setUploadSemester(e.target.value as 'HK1' | 'HK2')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900 bg-white"
                  >
                    <option value="HK1">Học kì I</option>
                    <option value="HK2">Học kì II</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block font-bold text-slate-800 mb-1">Thời gian (phút)</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={uploadDuration}
                    onChange={(e) => setUploadDuration(Number(e.target.value) || 15)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900"
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="block font-bold text-slate-800 mb-1">
                    Thời gian giao đề (Bắt đầu) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={uploadStartTime}
                    onChange={(e) => setUploadStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900 bg-white"
                    required
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="block font-bold text-slate-800 mb-1">
                    Thời gian kết thúc <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={uploadEndTime}
                    onChange={(e) => setUploadEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900 bg-white"
                    required
                  />
                </div>

                <div className="sm:col-span-12">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                    <div className="font-bold text-emerald-900">
                      Công thức tính điểm chuẩn Kiểm tra thường xuyên (Lớp 10, 11, 12):
                    </div>
                    <p className="text-emerald-800 leading-relaxed">
                      • <strong>Phần I (Trắc nghiệm nhiều lựa chọn):</strong> <strong>1,0 điểm/câu</strong>, tối đa{' '}
                      <strong>8,0 điểm / 8 câu</strong>.<br />
                      • <strong>Phần II (Câu Đúng/Sai):</strong> mỗi ý nhỏ đúng được{' '}
                      <strong>0,25 điểm/ý</strong> (1 ý: 0,25đ · 2 ý: 0,50đ · 3 ý: 0,75đ · 4 ý: 1,00đ).
                    </p>
                  </div>
                </div>
              </div>

              {/* Raw Text / Paste Area */}
              <div className="space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-bold text-slate-800">
                    Nội dung câu hỏi (tự động điền khi chọn tệp, hoặc dán trực tiếp từ Word)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setUploadRawText(GRADE_SAMPLE_TEMPLATES[activeGrade]);
                      if (!uploadTitle.trim()) {
                        setUploadTitle(
                          `Đề Kiểm Tra Thường Xuyên 15 Phút — ${bookName} (Lớp ${activeGrade})`
                        );
                      }
                    }}
                    className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                  >
                    + Chèn mẫu đề KTTX Lớp {activeGrade}
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={uploadRawText}
                  onChange={(e) => setUploadRawText(e.target.value)}
                  onPaste={(e) => {
                    const html = e.clipboardData?.getData('text/html');
                    if (html && /<table/i.test(html)) {
                      e.preventDefault();
                      const structured = convertClipboardHtmlToStructuredText(html);
                      const nextText =
                        structured?.text || e.clipboardData.getData('text/plain');
                      if (structured?.tables && Object.keys(structured.tables).length > 0) {
                        setExtractedTables((prev) => ({ ...prev, ...structured.tables }));
                      }
                      setUploadRawText((prev) => (prev ? `${prev}\n${nextText}` : nextText));
                    }
                  }}
                  placeholder={`Dán nội dung đề KTTX Lớp ${activeGrade} vào đây (đánh dấu * trước đáp án đúng, VD: *B. Nội dung đáp án đúng; hoặc ghi (Đúng)/(Sai) ở câu Đúng/Sai)...`}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono text-xs text-slate-900 leading-relaxed"
                />

                {/* Live Parse Summary */}
                {(uploadRawText.trim() || attachedFileName) && (
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2 text-[11px] text-slate-700">
                    <span className="font-bold text-slate-900">Nhận diện tự động:</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                      Phần I (TN): {liveParsePreview.parsedCountI} câu
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 font-bold">
                      Phần II (Đ/S): {liveParsePreview.parsedCountII} câu
                    </span>
                    {liveParsePreview.parsedCountIII > 0 && (
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 font-bold">
                        Phần III (TLN): {liveParsePreview.parsedCountIII} câu
                      </span>
                    )}
                    {liveParsePreview.tableCount > 0 && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {liveParsePreview.tableCount} bảng
                      </span>
                    )}
                    {liveParsePreview.imageCount > 0 && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {liveParsePreview.imageCount} ảnh
                      </span>
                    )}
                  </div>
                )}
              </div>

              {uploadError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{uploadError}</span>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsUploadModalOpen(false);
                    setUploadError(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={uploadSubmitting || isReadingFile}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {uploadSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang lưu đề...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4" />
                      <span>Lưu Đề KTTX Lớp {activeGrade}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Timing Configuration Modal for any Exam */}
      {timingModalExam && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setTimingModalExam(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 relative my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-700" />
                <span>Cài Đặt Giờ Thi / Giao Đề</span>
              </h3>
              <button
                onClick={() => setTimingModalExam(null)}
                className="p-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600">
                Đề kiểm tra: <strong className="text-slate-900">{timingModalExam.title}</strong> (Mã: {timingModalExam.code})
              </p>

              <div>
                <label className="block font-bold text-slate-800 mb-1">Thời gian giao đề (Bắt đầu) <span className="text-rose-600">*</span></label>
                <input
                  type="datetime-local"
                  value={timingModalStartTime}
                  onChange={(e) => setTimingModalStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">Thời gian kết thúc <span className="text-rose-600">*</span></label>
                <input
                  type="datetime-local"
                  value={timingModalEndTime}
                  onChange={(e) => setTimingModalEndTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600 text-slate-900 bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setTimingModalExam(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!timingModalStartTime || !timingModalEndTime) {
                    alert('Vui lòng chọn đầy đủ thời gian giao đề và thời gian kết thúc!');
                    return;
                  }
                  if (new Date(timingModalEndTime).getTime() <= new Date(timingModalStartTime).getTime()) {
                    alert('Thời gian kết thúc phải diễn ra sau thời gian giao đề!');
                    return;
                  }
                  const updated = {
                    ...examTimings,
                    [timingModalExam.id]: {
                      startTime: timingModalStartTime,
                      endTime: timingModalEndTime,
                    },
                  };
                  setExamTimings(updated);
                  try {
                    localStorage.setItem('agritech_exam_timings', JSON.stringify(updated));
                  } catch {}
                  alert('Đã lưu thời gian giao đề và kết thúc thành công!');
                  setTimingModalExam(null);
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer shadow-xs"
              >
                Lưu Giờ Thi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
