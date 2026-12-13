import { ChapterReviewItem } from './chapterReviewData';

export type CyberSafetyGroupCode =
  | 'ATM1'
  | 'ATM2'
  | 'ATM3'
  | 'ATM4'
  | 'ATM5'
  | 'ATM6'
  | 'ATM7'
  | 'ATM8';

export interface CyberSafetyFrameworkGroup {
  code: CyberSafetyGroupCode;
  shortName: string;
  name: string;
  tt02Codes: string;
  nc1Codes: string;
  coreContent: string;
  assessmentEvidence: string;
}

export interface CyberSafetyLessonItem extends CyberSafetyFrameworkGroup {
  activityRef: string;
  lessonIntegration: string;
}

export interface CyberSafetyScenario6Parts {
  title: string;
  appliedScope: string;
  context: string;
  decisionPoint: string;
  groupTask: string;
  expectedBehavior: string;
  expectedEvidence: string;
  teacherNote: string;
}

export interface CyberSafetyRubricLevel {
  level: 'Mức Tốt' | 'Mức Khá' | 'Mức Đạt / Cần củng cố';
  descriptor: string;
}

export interface CyberSafetyPlanIntegration {
  themeLabel: string;
  gradeFocusNote: string;
  integratedObjective: string;
  rationale: string;
  items: CyberSafetyLessonItem[];
  scenario: CyberSafetyScenario6Parts;
  rubricLevels: CyberSafetyRubricLevel[];
}

export interface DomainContextForCyberSafety {
  aiUseCase: string;
  sensorExample: string;
  officialSource: string;
  careerOrientation: string;
  localPracticeExample: string;
}

/**
 * Khung 8 nhóm nội dung cốt lõi Giáo dục An toàn mạng toàn diện (ATM1–ATM8)
 * Theo Công văn số 6206/BGDĐT-GDPT ngày 14/09/2026, Thông tư 02/2025/TT-BGDĐT (24/01/2025)
 * và Công văn số 3456/BGDĐT-GDPT (27/06/2025) – Cấp THPT (Bậc 5 – Nâng cao 1: NC1).
 */
export const CYBER_SAFETY_FRAMEWORK: Record<CyberSafetyGroupCode, CyberSafetyFrameworkGroup> = {
  ATM1: {
    code: 'ATM1',
    shortName: 'Thông tin số & rủi ro tin giả',
    name: 'ATM1. Khai thác, đánh giá thông tin số và nhận diện rủi ro thông tin',
    tt02Codes: '1.1; 1.2; 1.3',
    nc1Codes: '1.1.NC1b; 1.2.NC1a; 1.2.NC1b; 1.3.NC1b',
    coreContent:
      'Áp dụng quy trình SIFT (Dừng lại – Tìm hiểu nguồn – Tìm nguồn tốt hơn – Truy nguyên tuyên bố); đánh giá độ tin cậy bảng/biểu đồ số liệu; nhận diện tin giả, quảng cáo trá hình, lừa đảo vật tư/việc làm và "buồng vang" thuật toán.',
    assessmentEvidence:
      'Phiếu kiểm chứng nguồn tin theo 4 bước SIFT; phân tích dấu hiệu tin giả/lừa đảo và đối chiếu nguồn chính thống.',
  },
  ATM2: {
    code: 'ATM2',
    shortName: 'Ứng xử văn minh & công dân số',
    name: 'ATM2. Giao tiếp, hợp tác, ứng xử và công dân số',
    tt02Codes: '2.1; 2.2; 2.3; 2.4; 2.5; 2.6',
    nc1Codes: '2.1.NC1a; 2.2.NC1a; 2.4.NC1a; 2.5.NC1a; 2.5.NC1b',
    coreContent:
      'Quy tắc ứng xử văn minh (netiquette) khi hợp tác/phản biện trực tuyến; nhận diện 5 hình thức bắt nạt mạng và dụ dỗ trực tuyến (online grooming); thực hành vai trò người chứng kiến tích cực (active bystander) và tôn trọng quyền hình ảnh/bí mật cá nhân.',
    assessmentEvidence:
      'Phiếu tự đánh giá ứng xử số; kịch bản phản hồi văn minh, không tiếp tay phát tán thông tin công kích; sản phẩm truyền thông tích cực.',
  },
  ATM3: {
    code: 'ATM3',
    shortName: 'Danh tính số & dữ liệu cá nhân',
    name: 'ATM3. Quản lí danh tính số, dữ liệu cá nhân và quyền riêng tư',
    tt02Codes: '2.6; 4.2',
    nc1Codes: '2.6.NC1b; 4.2.NC1a; 4.2.NC1b; 4.2.NC1c',
    coreContent:
      'Quản lí dấu vết số (digital footprint) và danh tiếng số; bảo vệ dữ liệu cá nhân theo Luật 91/2025/QH15: biểu mẫu khảo sát ẩn danh, không quay/đăng mặt người khi chưa có sự đồng ý, phân quyền chia sẻ Google Drive/Sheets đúng đối tượng.',
    assessmentEvidence:
      'Bảng rà soát dữ liệu được công khai/cần bảo vệ; kiểm tra cấu hình quyền riêng tư tệp chia sẻ nhóm và hồ sơ cá nhân.',
  },
  ATM4: {
    code: 'ATM4',
    shortName: 'An toàn thiết bị, tài khoản & sự cố',
    name: 'ATM4. An toàn thiết bị, tài khoản và ứng phó sự cố',
    tt02Codes: '4.1; 4.2; 5.1; 5.2',
    nc1Codes: '4.1.NC1a; 4.1.NC1b; 4.1.NC1c; 5.1.NC1a; 5.2.NC1b',
    coreContent:
      'Thực hành 5 thói quen bảo mật (mật khẩu ≥12 kí tự không dùng lại, 2FA, không chia sẻ OTP, cảnh giác link/mã QR giả, đăng xuất thiết bị công cộng); đánh giá an toàn cảm biến IoT/camera (đổi mật khẩu mặc định); ứng phó sự cố theo quy trình Nhận biết – Suy xét – Hành động.',
    assessmentEvidence:
      'Bảng kiểm bảo mật tài khoản & thiết bị IoT; sơ đồ mô phỏng quy trình xử lí sự cố, lưu bằng chứng, chặn – báo cáo và phục hồi.',
  },
  ATM5: {
    code: 'ATM5',
    shortName: 'Sức khỏe số & môi trường thiết bị',
    name: 'ATM5. Sức khỏe số, an sinh số và cân bằng đời sống số',
    tt02Codes: '4.3; 4.4 [KK]',
    nc1Codes: '4.3.NC1a; 4.3.NC1b; 4.4.NC1a',
    coreContent:
      'Quản lí thời gian màn hình, nhận diện cơ chế giữ chân (cuộn vô tận, phần thưởng biến đổi, thông báo), lập kế hoạch cân bằng đời sống số; nâng cao trách nhiệm môi trường về vòng đời thiết bị số/IoT, tiết kiệm năng lượng và xử lí rác thải điện tử đúng quy định.',
    assessmentEvidence:
      'Kế hoạch cân bằng đời sống số (1 tuần); bảng đánh giá vòng đời thiết bị/cảm biến và phương án xử lí rác thải điện tử.',
  },
  ATM6: {
    code: 'ATM6',
    shortName: 'Sáng tạo số & bản quyền',
    name: 'ATM6. Sáng tạo nội dung số, bản quyền và trách nhiệm số',
    tt02Codes: '3.1; 3.2; 3.3; 3.4',
    nc1Codes: '3.1.NC1a; 3.2.NC1a; 3.3.NC1a; 2.2.NC1c',
    coreContent:
      'Tạo sản phẩm số tích cực, tôn trọng bản quyền và giấy phép Creative Commons (CC), ghi nguồn dữ liệu/ảnh/video đúng quy cách; trung thực với số liệu thí nghiệm – thực hành; không tạo hoặc phát tán nội dung sai lệch, gây hại.',
    assessmentEvidence:
      'Sản phẩm số (infographic/báo cáo/video) có mục trích dẫn nguồn & giấy phép hợp lệ; biên bản đối chiếu số liệu thực hành trung thực.',
  },
  ATM7: {
    code: 'ATM7',
    shortName: 'Sử dụng AI an toàn & kiểm chứng',
    name: 'ATM7. Sử dụng AI an toàn khi học tập và sinh hoạt',
    tt02Codes: '6.1; 6.2; 6.3',
    nc1Codes: '6.1.NC1a; 6.2.NC1c; 6.3.NC1a; 6.3.NC1b',
    coreContent:
      'Nhận diện 3 rủi ro AI (lộ dữ liệu cá nhân, ảo giác AI, lạm dụng thay thế học tập); áp dụng quy trình kiểm chứng kết quả AI trong 5 phút bằng nguồn độc lập (không dùng AI khác kiểm tra AI, ghi nguồn gốc thực); khai báo minh bạch phần dùng AI và nhận diện deepfake.',
    assessmentEvidence:
      'Bản ghi kiểm chứng kết quả AI 4 bước (trong 5 phút); sản phẩm học tập có chú thích minh bạch cách dùng AI và nguồn gốc độc lập.',
  },
  ATM8: {
    code: 'ATM8',
    shortName: 'Hỗ trợ sự cố 3 mức & cộng đồng số',
    name: 'ATM8. Tìm kiếm hỗ trợ, phục hồi và đóng góp cộng đồng số',
    tt02Codes: '2.2; 2.3; 4.3; 5.4',
    nc1Codes: '2.2.NC1a; 2.3.NC1b; 4.3.NC1b; 5.4.NC1b',
    coreContent:
      'Phân loại sự cố số 3 mức (Mức 1 nhẹ – Mức 2 trung bình – Mức 3 nghiêm trọng/khẩn cấp); biết lưu bằng chứng đúng pháp luật (không lưu/chuyển tiếp hình ảnh nhạy cảm liên quan người dưới 18 tuổi), kết nối kênh hỗ trợ nhà trường, Tổng đài 111, Công an 113 và hỗ trợ bạn bè.',
    assessmentEvidence:
      'Sơ đồ chuỗi tìm kiếm hỗ trợ 3 mức; mô phỏng quy trình báo cáo, bảo vệ nạn nhân và hỗ trợ bạn bè xây dựng không gian mạng an toàn.',
  },
};

export const CYBER_SAFETY_GROUP_LIST: CyberSafetyFrameworkGroup[] =
  Object.values(CYBER_SAFETY_FRAMEWORK);

export const CYBER_SAFETY_LEGAL_PILLARS: string[] = [
  'Công văn số 6206/BGDĐT-GDPT (14/09/2026): Triển khai giáo dục an toàn mạng toàn diện trong các cơ sở GDPT (8 nhóm ATM1–ATM8).',
  'Thông tư số 02/2025/TT-BGDĐT (24/01/2025) & Công văn số 3456/BGDĐT-GDPT (27/06/2025): Khung Năng lực số cấp THPT (Bậc 5 – Nâng cao 1: NC1).',
  'Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 & Nghị định 356/2025/NĐ-CP (hiệu lực 01/01/2026): Bảo vệ dữ liệu học sinh, gia đình, hộ sản xuất.',
  'Luật Trí tuệ nhân tạo số 134/2025/QH15 (hiệu lực 01/03/2026) & Luật An ninh mạng số 116/2025/QH15 (hiệu lực 01/07/2026 – Điều 16 bảo vệ trẻ em trên không gian mạng).',
];

export const GRADE_CYBER_SAFETY_FOCUS: Record<'10' | '11' | '12', string> = {
  '10': 'Trọng tâm Lớp 10 (NC1 nền tảng): Quy trình SIFT kiểm chứng thông tin trồng trọt – vật tư nông nghiệp; biểu mẫu khảo sát ẩn danh (Luật 91/2025/QH15); 3 tiêu chí đánh giá thiết bị IoT (Dữ liệu – Bảo mật – Vòng đời & rác thải điện tử); quy trình 5 phút kiểm chứng AI và bản quyền Creative Commons.',
  '11': 'Trọng tâm Lớp 11 (NC1 vận dụng): Kiểm chứng tin dịch bệnh/thuốc thú y theo SIFT; 5 hình thức bắt nạt mạng & vai trò người chứng kiến tích cực; 5 thói quen bảo mật tài khoản – 2FA/OTP & mã QR giả; ứng phó sự cố theo quy trình Nhận biết – Suy xét – Hành động và kiểm chứng khuyến nghị AI bằng nguồn thú y độc lập.',
  '12': 'Trọng tâm Lớp 12 (NC1 tổng hợp & hướng nghiệp): Trách nhiệm pháp lí của công dân số từ đủ 16 tuổi (Luật 116/2025/QH15, Luật 91/2025/QH15, Luật 134/2025/QH15, BLDS/BLHS); quản lí dấu vết số gắn hướng nghiệp lâm – ngư nghiệp & phòng lừa đảo tuyển sinh; sức khỏe số mùa ôn thi THPT; phát hiện biểu đồ gây hiểu lầm, deepfake và kênh hỗ trợ 3 mức.',
};

/**
 * 6 quy tắc bảo vệ dữ liệu học sinh & nguyên tắc an toàn tâm lí trong lớp học
 * (Mục 5.3b, 7.2 & Phụ lục 4 – Tài liệu tập huấn Bộ GD&ĐT tháng 10/2026)
 */
export const STUDENT_DATA_PROTECTION_RULES: string[] = [
  '1. Giữ tình huống ở dạng giả định an toàn tâm lí: Luôn dùng nhân vật thứ ba ("một bạn học sinh", "một nhóm sản xuất"); tuyệt đối không yêu cầu HS kể sự cố cá nhân, không truy vấn công khai và không đổ lỗi cho nạn nhân.',
  '2. Không nhập dữ liệu cá nhân HS vào công cụ AI công cộng: Không đưa họ tên, lớp, điểm số, hình ảnh rõ mặt, số điện thoại hay thông tin gia đình của HS/hộ nông dân vào ChatGPT/AI trực tuyến (Luật 91/2025/QH15).',
  '3. Biểu mẫu khảo sát – thực địa phải ẩn danh tối đa: Chỉ thu thập thông số kỹ thuật cần thiết; không thu CCCD, SĐT, email cá nhân khi không bắt buộc.',
  '4. Phân quyền chia sẻ tài liệu nhóm chặt chẽ: Thiết lập quyền Google Drive/Docs/Sheets đúng phạm vi lớp/nhóm; không mở công khai "Bất kì ai có đường dẫn đều chỉnh sửa được".',
  '5. Tôn trọng quyền hình ảnh & bản quyền: Xin phép trước khi chụp ảnh/ghi hình người khác trong tiết thực hành hoặc tham quan sản xuất; ghi nguồn rõ ràng theo giấy phép Creative Commons.',
  '6. Bảo mật khi xử lí sự cố liên quan người dưới 18 tuổi: Nếu phát hiện nội dung nhạy cảm/xâm hại, KHÔNG tải về, KHÔNG chụp lại, KHÔNG chuyển tiếp; chỉ ghi nhận nền tảng, tài khoản, đường dẫn, thời điểm và báo ngay cho BGH/cơ quan chức năng.',
];

export const INCIDENT_SUPPORT_LEVELS: string[] = [
  'Mức 1 (Nhẹ – nhầm nguồn tin, lộ quyền chia sẻ tệp, bình luận chưa chuẩn mực): GV bộ môn/GVCN hướng dẫn HS xử lí trực tiếp (kiểm chứng lại, thu hồi quyền, gỡ/chỉnh sửa) và rút kinh nghiệm an toàn.',
  'Mức 2 (Trung bình – bắt nạt mạng lặp lại, giả mạo tài khoản, lừa đảo vật tư/học phí, rò rỉ dữ liệu): Phối hợp GVCN + Đầu mối an toàn số/Tư vấn học đường + Phụ huynh + BGH để lưu bằng chứng hợp lệ, chặn – báo cáo nền tảng và hỗ trợ HS.',
  'Mức 3 (Nghiêm trọng/Khẩn cấp – đe dọa, tống tiền, dụ dỗ trực tuyến, xâm hại trẻ em, thiệt hại tài sản lớn): Báo ngay BGH + Phụ huynh + Công an 113 + Tổng đài quốc gia bảo vệ trẻ em 111 (miễn phí 24/7) và kết nối hỗ trợ tâm lí kịp thời.',
];

function makeCyberItem(
  code: CyberSafetyGroupCode,
  activityRef: string,
  lessonIntegration: string
): CyberSafetyLessonItem {
  return {
    ...CYBER_SAFETY_FRAMEWORK[code],
    activityRef,
    lessonIntegration,
  };
}

function buildStandardRubric(
  codesLabel: string,
  focusAction: string
): CyberSafetyRubricLevel[] {
  return [
    {
      level: 'Mức Tốt',
      descriptor: `Chủ động thực hiện đầy đủ và chính xác các yêu cầu An toàn mạng (${codesLabel}): ${focusAction}; giải thích được căn cứ pháp lí/kĩ thuật (Luật 91/2025, quy trình SIFT/kiểm chứng AI 5 phút/bảo mật tài khoản) và hỗ trợ bạn cùng nhóm thực hành an toàn.`,
    },
    {
      level: 'Mức Khá',
      descriptor: `Thực hiện đúng phần lớn yêu cầu An toàn mạng (${codesLabel}) trong tình huống bài học; biết kiểm chứng thông tin hoặc bảo vệ dữ liệu cá nhân nhưng cần hoàn thiện thêm bước ghi nguồn gốc độc lập hoặc mô tả rõ kênh báo cáo sự cố 3 mức.`,
    },
    {
      level: 'Mức Đạt / Cần củng cố',
      descriptor: `Bước đầu nhận diện được rủi ro số cơ bản (${codesLabel}) dưới sự gợi mở của GV; còn nhầm lẫn khi đối chiếu nguồn độc lập, phân quyền tài liệu hoặc xử lí tình huống giả định (GV hướng dẫn củng cố quy trình Nhận biết – Suy xét – Hành động).`,
    },
  ];
}

/**
 * Xây dựng nội dung tích hợp Giáo dục An toàn mạng toàn diện (CV 6206/BGDĐT-GDPT)
 * gắn tự nhiên, đặc thù với từng bài học Công nghệ Lớp 10 (Trồng trọt), Lớp 11 (Chăn nuôi)
 * và Lớp 12 (Lâm nghiệp – Thủy sản), bảo đảm phủ đủ ATM1–ATM8 trên từng khối lớp.
 */
export function buildCyberSafetyIntegrationForLesson(
  chapter: ChapterReviewItem,
  cleanTitle: string,
  isPractical: boolean,
  domainLabel: string,
  domainCtx: DomainContextForCyberSafety
): CyberSafetyPlanIntegration {
  const titleLower = cleanTitle.toLowerCase();
  const grade = chapter.grade;
  const gradeFocusNote = GRADE_CYBER_SAFETY_FOCUS[grade];
  const gradeLegalNote =
    grade === '12'
      ? ' gắn trách nhiệm pháp lí của công dân số từ đủ 16 tuổi (Luật An ninh mạng 116/2025/QH15, Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Luật AI 134/2025/QH15)'
      : grade === '11'
      ? ' gắn kĩ năng vận dụng quy trình Nhận biết – Suy xét – Hành động và bảo vệ dữ liệu cá nhân (Luật 91/2025/QH15)'
      : ' gắn nền tảng bảo vệ dữ liệu cá nhân (Luật 91/2025/QH15) và thói quen số an toàn bậc THPT (NC1)';

  // 1. Bài Thực hành / Dự án (Lớp 10 Bài 6, 10, 14, 22, 28; Lớp 11 Bài 10; Lớp 12 Bài 12)
  if (isPractical) {
    return {
      themeLabel: 'Bảo vệ dữ liệu khi ghi hình thực hành, phân quyền chia sẻ & trung thực số liệu',
      gradeFocusNote,
      integratedObjective: `Học sinh thực hiện được thao tác bảo vệ dữ liệu cá nhân, kiểm soát quyền chia sẻ tệp và tạo sản phẩm số có trích dẫn bản quyền (4.2.NC1a, 4.2.NC1b, 3.1.NC1a, 3.3.NC1a); qua đó hoàn thành đúng quy trình bài "${cleanTitle}" và lập báo cáo kết quả thực hành khách quan; cụ thể là không chụp/đăng hình ảnh rõ mặt bạn học khi chưa xin phép, thiết lập phân quyền Google Sheets đúng nhóm, trung thực với số liệu đo được và xử lí rác thải/pin thiết bị đo đúng quy định (ATM3, ATM5, ATM6).`,
      rationale: `Trong giờ thực hành "${cleanTitle}", HS thường sử dụng điện thoại/máy tính bảng chụp ảnh minh chứng quy trình và nhập số liệu chung lên Google Sheets, rất phù hợp tích hợp bảo vệ quyền hình ảnh – phân quyền chia sẻ (ATM3), trung thực số liệu – bản quyền (ATM6) và tiết kiệm năng lượng/xử lí pin thiết bị đo đúng cách (ATM5).`,
      items: [
        makeCyberItem(
          'ATM3',
          'Hoạt động 2.1 & 2.2',
          `Chỉ chụp cận cảnh mẫu vật/dụng cụ thực hành "${cleanTitle}", không quay/chụp rõ mặt bạn học hoặc thông tin định danh cá nhân khi chưa có sự đồng ý (Điều 32 BLDS, Luật 91/2025/QH15); cài đặt quyền chia sẻ bảng số liệu thực hành trong phạm vi 8 nhóm và GV (không mở công khai "Ai có đường dẫn đều sửa được").`
        ),
        makeCyberItem(
          'ATM6',
          'Hoạt động 2.2 & 4',
          `Ghi nhận trung thực 100% số liệu đo đạc/quan sát thực tế trong "${cleanTitle}" (không chỉnh sửa số liệu giả hoặc sao chép ảnh mạng làm minh chứng nhóm); ghi nguồn trích dẫn rõ ràng khi dùng biểu đồ/hình ảnh tham khảo theo giấy phép Creative Commons.`
        ),
        makeCyberItem(
          'ATM5',
          'Hoạt động 2.2 & 4',
          `Sử dụng thiết bị ghi hình/đo điện tử đúng mục đích học tập (không tranh thủ lướt mạng xã hội trong giờ thực hành); bảo quản thiết bị đo và thu gom pin hỏng/rác thải điện tử đúng nơi quy định theo nguyên tắc vòng đời thiết bị bền vững (4.4.NC1a).`
        ),
      ],
      scenario: {
        title: `Tình huống thực hành an toàn dữ liệu & trung thực số liệu trong "${cleanTitle}"`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM3, ATM5, ATM6 · Mã NC1: 4.2.NC1a, 4.2.NC1b, 3.3.NC1a, 4.4.NC1a`,
        context: `Trong buổi thực hành "${cleanTitle}", một nhóm học sinh (giả định) vì thao tác đo lần đầu bị lệch nên định tải ảnh kết quả có sẵn trên mạng về chèn vào báo cáo; đồng thời một thành viên đăng ảnh chụp toàn cảnh phòng thực hành có rõ mặt nhiều bạn cùng tên lớp, số điện thoại nhóm trưởng lên mạng xã hội kèm đường dẫn Google Sheets để chế độ "Bất kì ai có đường dẫn đều chỉnh sửa được".`,
        decisionPoint: `Nếu em là thành viên của nhóm, em sẽ đề xuất dừng và điều chỉnh những thao tác nào ngay lập tức để vừa đảm bảo trung thực khoa học vừa bảo vệ dữ liệu cá nhân của cả lớp?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) rà soát 03 rủi ro trong tình huống (quyền hình ảnh & dữ liệu cá nhân, quyền chỉnh sửa tệp công khai, đạo đức trung thực số liệu), sau đó kiểm tra lại ngay cài đặt quyền chia sẻ thư mục báo cáo thực hành của chính nhóm mình.`,
        expectedBehavior: `Đề nghị giữ nguyên số liệu đo thực tế và phân tích nguyên nhân sai số thay vì dùng ảnh mạng (ATM6); gỡ/che thông tin cá nhân và chỉ đăng ảnh mẫu vật khi đã xin phép (ATM3); chuyển Google Sheets về chế độ "Chỉ thành viên nhóm và GV được chỉnh sửa" (ATM3); tắt thông báo mạng xã hội khi thực hành và thu gom pin/linh kiện đo hỏng đúng quy định (ATM5).`,
        expectedEvidence: `Ảnh chụp cấu hình phân quyền chia sẻ đúng quy định của thư mục nhóm (ATM3) và bảng số liệu thực hành trung thực có ghi rõ nguồn ảnh/tài liệu tham khảo (ATM6).`,
        teacherNote: `GV kiểm tra nhanh quyền chia sẻ tệp chung của lớp trước khi kết thúc tiết; nhắc HS tuyệt đối không đưa danh sách tên – điểm số của nhóm vào công cụ AI công cộng để nhờ viết báo cáo thực hành.`,
      },
      rubricLevels: buildStandardRubric(
        'ATM3, ATM5, ATM6',
        'chụp minh chứng không lộ mặt/dữ liệu cá nhân, phân quyền tệp nhóm đúng đối tượng và báo cáo trung thực số liệu thực hành có ghi nguồn'
      ),
    };
  }

  // 2. Bài mở đầu / Vai trò & triển vọng ngành (Lớp 10 Bài 1, Lớp 11 Bài 1, Lớp 12 Bài 1 & Bài 8)
  if (/giới thiệu về trồng trọt|vai trò và triển vọng/i.test(titleLower)) {
    const extraGrade12Item =
      grade === '12'
        ? [
            makeCyberItem(
              'ATM3',
              'Hoạt động 2 & 4',
              `Quản lí dấu vết số (digital footprint) và danh tiếng số khi xây dựng hồ sơ hướng nghiệp/tuyển sinh ngành ${domainLabel.toLowerCase()}; bảo vệ CCCD, mã định danh và thông tin hồ sơ cá nhân theo Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15.`
            ),
          ]
        : [];
    const codes = grade === '12' ? 'ATM1, ATM3, ATM5, ATM7' : 'ATM1, ATM5, ATM7';
    return {
      themeLabel: 'Định hướng nghề nghiệp số, kiểm chứng thông tin theo SIFT & cân bằng sức khỏe số',
      gradeFocusNote,
      integratedObjective: `Học sinh áp dụng được quy trình SIFT để đánh giá độ tin cậy thông tin, kiểm chứng kết quả AI trong 5 phút và lập kế hoạch cân bằng đời sống số (1.2.NC1a, 1.2.NC1b, 4.3.NC1a, 6.2.NC1c); qua đó trình bày chính xác vai trò, triển vọng và định hướng nghề nghiệp trong "${cleanTitle}"; cụ thể là nhận diện tin giả tuyển dụng/tuyển sinh, không nhập dữ liệu cá nhân vào AI và duy trì thói quen dùng thiết bị số lành mạnh (${codes})${gradeLegalNote}.`,
      rationale: `Bài học mở đầu gắn trực tiếp với định hướng nghề nghiệp, tìm hiểu số liệu sản xuất và triển vọng ${domainLabel.toLowerCase()}, phù hợp tự nhiên để rèn quy trình SIFT chống lừa đảo việc làm/học bổng (ATM1), sức khỏe số (ATM5) và dùng AI tra cứu có kiểm chứng (ATM7).`,
      items: [
        makeCyberItem(
          'ATM1',
          'Hoạt động 1 & 2',
          `Áp dụng quy trình 4 bước SIFT (Dừng lại – Tìm hiểu nguồn – Tìm nguồn tốt hơn – Truy nguyên tuyên bố) khi tra cứu số liệu thị trường, tuyển sinh và cơ hội nghề nghiệp ${domainLabel.toLowerCase()} từ nguồn chính thống (${domainCtx.officialSource}); nhận diện tin lừa đảo "việc nhẹ lương cao", "học bổng/thực tập đóng phí trước".`
        ),
        ...extraGrade12Item,
        makeCyberItem(
          'ATM5',
          'Hoạt động 2 & 4',
          `Nhận diện các cơ chế giữ chân của mạng xã hội (cuộn vô tận, thông báo, phần thưởng biến đổi); xây dựng kế hoạch cân bằng thời gian màn hình khi tự học (đặc biệt không dùng điện thoại 30 phút trước khi ngủ) gắn trải nghiệm thực tiễn lao động sản xuất.`
        ),
        makeCyberItem(
          'ATM7',
          'Hoạt động 2 & 4',
          `Thực hành quy trình kiểm chứng kết quả AI trong 5 phút (xác định số liệu ưu tiên → đối chiếu nguồn độc lập từ ${domainCtx.officialSource} → so sánh chi tiết → ghi nguồn gốc thực, không ghi "nguồn: AI"); không nhập thông tin cá nhân/gia đình vào công cụ AI công cộng.`
        ),
      ],
      scenario: {
        title: `Xử lí tình huống: Tin tuyển thực tập/học bổng ngành ${domainLabel} nghi lừa đảo trên mạng xã hội`,
        appliedScope: `Công nghệ Lớp ${grade} · ${codes} · Mã NC1: 1.2.NC1a, 1.2.NC1b, 4.3.NC1a, 6.2.NC1c`,
        context: `Một bạn học sinh THPT (giả định) đang tìm hiểu triển vọng nghề nghiệp "${cleanTitle}" thì thấy bài đăng chạy quảng cáo: "Tuyển học sinh THPT trải nghiệm nông nghiệp công nghệ cao lương 15 triệu/tháng, nhận chứng chỉ quốc tế ngay – chỉ còn 5 suất trong 2 giờ, nhắn tin gửi ảnh CCCD và chuyển phí làm hồ sơ 300.000đ", kèm video giới thiệu có giọng đọc và khẩu hình hơi lệch nghi tạo bằng AI.`,
        decisionPoint: `Bạn học sinh nên dừng lại kiểm chứng theo các bước nào trước khi tương tác, và làm sao để kiểm tra thông tin tuyển sinh/ngành nghề mà không bị thao túng cảm xúc?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) vận dụng 4 bước SIFT (ATM1) và quy trình kiểm chứng AI/deepfake (ATM7) để chỉ ra tối thiểu 03 dấu hiệu lừa đảo – thao túng tâm lí khẩn cấp, xác định 02 nguồn đối chiếu chính thống và lập cam kết cân bằng thời gian học tập trên thiết bị số trong tuần (ATM5).`,
        expectedBehavior: `Dừng lại không chuyển tiền/không gửi ảnh CCCD (ATM1/ATM3); tìm hiểu tài khoản đăng bài và đối chiếu cổng thông tin Bộ NN&PTNT/cơ sở đào tạo uy tín bằng nguồn độc lập thay vì hỏi AI xác nhận (ATM1/ATM7); nhận diện dấu hiệu tạo áp lực thời gian và video AI giả mạo; chia sẻ cảnh báo an toàn cho bạn bè.`,
        expectedEvidence: `Phiếu kiểm chứng 4 bước SIFT của 8 nhóm (ATM1); bản ghi kiểm chứng số liệu AI trong 5 phút có ghi nguồn gốc thực (ATM7) và kế hoạch cân bằng đời sống số 1 tuần (ATM5).`,
        teacherNote: `GV giữ tình huống hoàn toàn giả định; nhấn mạnh nguyên tắc không bao giờ gửi ảnh CCCD/mã OTP/phí hồ sơ qua tin nhắn mạng xã hội và nhắc HS kênh hỗ trợ khi gặp lừa đảo trực tuyến (GVCN, phụ huynh, Tổng đài 111 / Công an 113).`,
      },
      rubricLevels: buildStandardRubric(
        codes,
        'áp dụng đủ 4 bước SIFT để phát hiện dấu hiệu lừa đảo tuyển dụng/thị trường, kiểm chứng số liệu AI bằng nguồn độc lập và lập được lịch cân bằng sức khỏe số khả thi'
      ),
    };
  }

  // 3. Bài Công nghệ cao / Tự động hóa / Cơ giới hóa / Trồng cây không dùng đất
  if (/công nghệ cao|không dùng đất|cơ giới hóa/i.test(titleLower)) {
    return {
      themeLabel: 'An toàn thiết bị IoT (3 tiêu chí), bảo mật tài khoản – 2FA/OTP & ứng phó sự cố',
      gradeFocusNote,
      integratedObjective: `Học sinh đánh giá được an toàn thiết bị thông minh/IoT và thực hành bảo vệ tài khoản, dữ liệu số theo quy trình ứng phó sự cố (4.1.NC1a, 4.1.NC1b, 4.2.NC1a, 4.4.NC1a, 6.2.NC1c); qua đó phân tích đúng nguyên lí vận hành của "${cleanTitle}"; cụ thể là áp dụng 5 thói quen bảo mật (mật khẩu ≥12 kí tự, 2FA, không chia sẻ OTP), đánh giá cảm biến IoT theo 3 tiêu chí Dữ liệu – Bảo mật – Vòng đời rác thải điện tử và kiểm chứng khuyến nghị điều khiển AI (ATM3, ATM4, ATM5, ATM7)${gradeLegalNote}.`,
      rationale: `Nội dung "${cleanTitle}" đề cập trực tiếp đến hệ thống cảm biến (${domainCtx.sensorExample}), điều khiển tự động và thiết bị thông minh; đây là điểm chạm lí tưởng theo Tài liệu Bộ GD&ĐT (Mục 5.6.2) để tích hợp 3 tiêu chí an toàn thiết bị IoT (Dữ liệu – Bảo mật – Vòng đời/rác thải điện tử), bảo mật tài khoản và ứng phó sự cố mạng.`,
      items: [
        makeCyberItem(
          'ATM3',
          'Hoạt động 2',
          `Phân loại dữ liệu vận hành nông trại/hệ thống trong "${cleanTitle}" (dữ liệu cảm biến kĩ thuật so với dữ liệu định danh chủ cơ sở, vị trí riêng tư, tài khoản thanh toán) để bảo vệ theo Luật 91/2025/QH15.`
        ),
        makeCyberItem(
          'ATM4',
          'Hoạt động 2 & 3',
          `Thực hành 5 thói quen bảo mật cho ứng dụng điều khiển IoT/nhà kính/chuồng kín/ao nuôi (mật khẩu ≥12 kí tự không dùng lại, bật 2FA, tuyệt đối không chia sẻ mã OTP, đổi mật khẩu mặc định camera/cảm biến, cập nhật phần mềm, cảnh giác link/mã QR giả); diễn tập ứng phó sự cố theo quy trình Nhận biết – Suy xét – Hành động.`
        ),
        makeCyberItem(
          'ATM5',
          'Hoạt động 2 & 4',
          `Đánh giá thiết bị công nghệ cao theo tiêu chí vòng đời & môi trường (4.4.NC1a): độ bền, khả năng sửa chữa, tiết kiệm điện năng và quy trình thu gom – xử lí rác thải điện tử (pin, mạch cảm biến, đèn LED, bộ điều khiển hỏng) an toàn.`
        ),
        makeCyberItem(
          'ATM7',
          'Hoạt động 2 & 4',
          `Kiểm chứng khuyến nghị điều chỉnh thông số tự động của AI đối với ngưỡng kĩ thuật SGK Công nghệ ${grade} trước khi áp dụng; không nhập dữ liệu nhạy cảm của cơ sở sản xuất vào công cụ AI công cộng.`
        ),
      ],
      scenario: {
        title: `Mô phỏng sự cố xâm nhập tài khoản & đánh giá 3 tiêu chí an toàn thiết bị IoT trong "${cleanTitle}"`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM3, ATM4, ATM5, ATM7 · Mã NC1: 4.1.NC1a, 4.1.NC1b, 4.2.NC1a, 4.4.NC1a, 6.2.NC1c`,
        context: `Một cơ sở áp dụng "${cleanTitle}" tại ${domainCtx.localPracticeExample} (tình huống giả định) lắp đặt bộ camera và ${domainCtx.sensorExample} nhưng vẫn giữ nguyên mật khẩu mặc định của nhà sản xuất. Một buổi tối, điện thoại quản lí nhận được tin nhắn SMS kèm đường link lạ và mã QR yêu cầu nhập mã OTP ngay để "cập nhật khẩn cấp phần mềm điều khiển tự động nếu không hệ thống sẽ ngắt lúc 22h".`,
        decisionPoint: `Người vận hành cần thực hiện những bước nào theo quy trình Nhận biết – Suy xét – Hành động để bảo vệ hệ thống, đồng thời thiết lập lại 3 tiêu chí an toàn thiết bị (Dữ liệu – Bảo mật – Vòng đời) ra sao?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) lập Bảng đánh giá 3 tiêu chí an toàn cho hệ thống IoT (Dữ liệu thu thập – Bảo mật mật khẩu/2FA/OTP – Vòng đời & xử lí rác thải điện tử khi thay cảm biến) và xây dựng sơ đồ 4 bước xử lí tin nhắn giả mạo đòi mã OTP.`,
        expectedBehavior: `Nhận biết ngay dấu hiệu giả mạo (link lạ, đòi OTP, tạo áp lực thời gian) → Suy xét không bấm link/không quét QR/không cung cấp OTP → Hành động: gọi trực tiếp kênh hỗ trợ chính thức của nhà cung cấp, đổi mật khẩu mặc định sang mật khẩu mạnh ≥12 kí tự, bật 2FA, kiểm tra lịch sử đăng nhập, lưu ảnh chụp tin nhắn lừa đảo để báo cáo (ATM4); kiểm soát dữ liệu camera không xâm phạm riêng tư (ATM3) và lên phương án thu gom cảm biến/pin hỏng đúng quy định (ATM5).`,
        expectedEvidence: `Bảng kiểm 3 tiêu chí an toàn thiết bị thông minh/IoT (Dữ liệu – Bảo mật – Vòng đời rác thải điện tử) và sơ đồ quy trình ứng phó sự cố Nhận biết – Suy xét – Hành động của 8 nhóm.`,
        teacherNote: `GV nhấn mạnh nguyên tắc: không có nhà cung cấp uy tín nào yêu cầu cung cấp mã OTP qua link lạ; mọi khuyến nghị tự động của AI cần có bước phê duyệt và giám sát của con người.`,
      },
      rubricLevels: buildStandardRubric(
        'ATM3, ATM4, ATM5, ATM7',
        'nêu đủ 5 thói quen bảo mật (mật khẩu ≥12 kí tự, 2FA, không chia sẻ OTP, đổi mật khẩu mặc định IoT, cảnh giác link/QR giả), đánh giá đúng 3 tiêu chí thiết bị thông minh và mô phỏng chuẩn quy trình Nhận biết – Suy xét – Hành động'
      ),
    };
  }

  // 4. Bài Tiêu chuẩn VietGAP (Lớp 11 Bài 18; Lớp 12 Bài 20)
  if (/vietgap/i.test(titleLower)) {
    return {
      themeLabel: 'Bảo vệ dữ liệu nhật kí điện tử VietGAP (Luật 91/2025/QH15), kiểm chứng QR & bản quyền',
      gradeFocusNote,
      integratedObjective: `Học sinh thực hiện được việc kiểm chứng nguồn tin/mã QR, phân loại bảo vệ dữ liệu cá nhân và tôn trọng bản quyền số (1.2.NC1a, 4.2.NC1a, 4.2.NC1c, 3.3.NC1a); qua đó vận dụng đúng quy trình "${cleanTitle}"; cụ thể là nhận diện tem nhãn VietGAP giả theo SIFT, ẩn danh dữ liệu cá nhân trong nhật kí điện tử theo Luật 91/2025/QH15 và thiết kế mẫu nhãn truy xuất nguồn gốc minh bạch bản quyền (ATM1, ATM3, ATM6)${gradeLegalNote}.`,
      rationale: `Sản xuất theo tiêu chuẩn VietGAP gắn chặt với nhật kí điện tử, mã QR truy xuất nguồn gốc và công bố chất lượng trên không gian mạng, là ngữ cảnh xác thực để rèn kiểm chứng thông tin/QR (ATM1), bảo vệ dữ liệu cá nhân hộ sản xuất (ATM3) và bản quyền nhãn hiệu (ATM6).`,
      items: [
        makeCyberItem(
          'ATM1',
          'Hoạt động 1 & 2',
          `Áp dụng quy trình SIFT kiểm chứng giấy chứng nhận VietGAP, mã số cơ sở và mã QR truy xuất nguồn gốc trên cổng thông tin chính thống (${domainCtx.officialSource}); nhận diện tem nhãn giả và bài quảng cáo sai sự thật về nông sản sạch.`
        ),
        makeCyberItem(
          'ATM3',
          'Hoạt động 2',
          `Phân biệt rõ dữ liệu bắt buộc công khai theo VietGAP (quy trình chăm sóc, ngày thu hoạch, lô hàng) với dữ liệu cá nhân cần bảo vệ theo Luật 91/2025/QH15 (CCCD, số điện thoại cá nhân, tài khoản ngân hàng, địa chỉ nhà riêng của chủ hộ) khi lập nhật kí điện tử.`
        ),
        makeCyberItem(
          'ATM6',
          'Hoạt động 4',
          `Thiết kế mẫu tem/infographic số giới thiệu sản phẩm đạt chuẩn VietGAP trung thực, trích dẫn đúng nguồn tiêu chuẩn/hình ảnh theo giấy phép Creative Commons, không sử dụng trái phép logo chứng nhận và không phát tán thông tin gây hiểu nhầm.`
        ),
      ],
      scenario: {
        title: `Rà soát dữ liệu nhật kí điện tử VietGAP & xử lí tem QR/logo giả mạo`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM1, ATM3, ATM6 · Mã NC1: 1.2.NC1a, 4.2.NC1a, 4.2.NC1c, 3.3.NC1a`,
        context: `Một hợp tác xã áp dụng "${cleanTitle}" (tình huống giả định) đăng tải công khai toàn bộ tập tin nhật kí sản xuất lên mạng để khách hàng quét mã QR, nhưng trong tệp có cả ảnh chụp CCCD chủ hộ, danh sách số điện thoại công nhân và hợp đồng ngân hàng; đồng thời phát hiện một gian hàng trực tuyến sao chép trái phép logo VietGAP của hợp tác xã để bán sản phẩm không rõ nguồn gốc.`,
        decisionPoint: `Nhóm tư vấn kĩ thuật cần xử lí tệp dữ liệu đã đăng như thế nào để tuân thủ Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, và hướng dẫn người tiêu dùng phân biệt tem VietGAP thật – giả ra sao?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) lập bảng 2 cột "Dữ liệu được công khai minh bạch" và "Dữ liệu cá nhân phải gỡ/ẩn danh" (ATM3), xây dựng hướng dẫn 3 bước kiểm chứng mã QR/chứng nhận VietGAP (ATM1) và thiết kế khung nhãn thông tin số tuân thủ bản quyền (ATM6).`,
        expectedBehavior: `Gỡ ngay ảnh CCCD, SĐT, hợp đồng ngân hàng khỏi tệp công khai và phân quyền chỉ cho phép xem phần thông tin truy xuất nguồn gốc (ATM3); đối chiếu mã chứng nhận trên cổng dữ liệu chính thức thay vì chỉ tin hình ảnh logo (ATM1); lưu bằng chứng gian hàng giả mạo logo để báo cáo sàn TMĐT/cơ quan quản lí và tạo ấn phẩm số có trích dẫn minh bạch (ATM6).`,
        expectedEvidence: `Bảng rà soát bảo vệ dữ liệu cá nhân nhật kí điện tử (ATM3); hướng dẫn kiểm chứng mã QR VietGAP (ATM1) và mẫu infographic/nhãn truy xuất có trích dẫn bản quyền (ATM6).`,
        teacherNote: `GV lưu ý HS kiểm tra kĩ tên miền đích trước khi bấm đường dẫn từ mã QR lạ để tránh rơi vào trang web lừa đảo (quishing – lừa đảo qua mã QR).`,
      },
      rubricLevels: buildStandardRubric(
        'ATM1, ATM3, ATM6',
        'phân tách chính xác dữ liệu truy xuất cần công khai với dữ liệu cá nhân cần bảo vệ theo Luật 91/2025/QH15, kiểm chứng được mã chứng nhận từ nguồn gốc và trích dẫn bản quyền đúng chuẩn'
      ),
    };
  }

  // 5. Bài Phòng trừ sâu bệnh / Phòng trị bệnh vật nuôi & thủy sản
  if (/(phòng.*trừ|phòng.*trị|dịch bệnh|sâu.*hại|bệnh.*hại|bệnh phổ biến|bệnh thủy sản)/i.test(titleLower)) {
    return {
      themeLabel: 'Kiểm chứng tin dịch bệnh theo SIFT, nhận diện AI giả mạo (deepfake) & hỗ trợ 3 mức',
      gradeFocusNote,
      integratedObjective: `Học sinh vận dụng được quy trình SIFT để kiểm chứng tin dịch bệnh, kiểm chứng kết quả AI trong 5 phút và thực hành quy trình báo cáo – tìm kiếm hỗ trợ sự cố số (1.2.NC1a, 1.2.NC1b, 6.2.NC1c, 6.3.NC1b, 2.2.NC1a); qua đó đề xuất đúng biện pháp kĩ thuật trong "${cleanTitle}"; cụ thể là phát hiện tin giả/video deepfake gây hoang mang, không chia sẻ thông tin chưa kiểm chứng và biết kết nối kênh hỗ trợ 3 mức (ATM1, ATM7, ATM8)${gradeLegalNote}.`,
      rationale: `Các thông tin về sâu bệnh hại, dịch bệnh vật nuôi – thủy sản và thuốc BVTV/thuốc thú y thường xuyên bị lợi dụng để tung tin giả gây hoang mang hoặc rao bán "thần dược" lừa đảo, rất phù hợp tích hợp SIFT (ATM1), kiểm chứng AI/deepfake (ATM7) và quy trình lưu bằng chứng – hỗ trợ cộng đồng (ATM8).`,
      items: [
        makeCyberItem(
          'ATM1',
          'Hoạt động 1 & 2',
          `Áp dụng 4 bước SIFT để kiểm chứng tin dịch bệnh và khuyến cáo phòng trị "${cleanTitle}" từ nguồn chính thống (${domainCtx.officialSource}); nhận diện bài viết giật gân, quảng cáo thuốc/chế phẩm "trị dứt điểm 100%" thao túng tâm lí lo lắng của người sản xuất.`
        ),
        makeCyberItem(
          'ATM7',
          'Hoạt động 2 & 3',
          `Nhận diện hình ảnh/video dịch bệnh tạo bằng AI (deepfake) bằng cách kiểm tra nguồn gốc và bối cảnh (không chỉ nhìn dấu hiệu kĩ thuật); thực hành kiểm chứng khuyến nghị phác đồ/thuốc của AI trong 5 phút bằng SGK và tài liệu thú y/BVTV độc lập để tránh ảo giác AI.`
        ),
        makeCyberItem(
          'ATM8',
          'Hoạt động 4',
          `Thực hành quy trình lưu bằng chứng hợp lệ (ảnh chụp bài đăng, đường dẫn, thời điểm), báo cáo tài khoản tung tin giả dịch bệnh/bán thuốc lừa đảo; biết phân loại sự cố 3 mức và hướng dẫn gia đình, cộng đồng liên hệ cơ quan thú y/BVTV hoặc kênh hỗ trợ chính thống.`
        ),
      ],
      scenario: {
        title: `Kiểm chứng tin giả dịch bệnh, ảnh AI giả mạo & hướng dẫn cộng đồng trong "${cleanTitle}"`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM1, ATM7, ATM8 · Mã NC1: 1.2.NC1a, 1.2.NC1b, 6.2.NC1c, 6.3.NC1b, 5.4.NC1b`,
        context: `Trong một nhóm mạng xã hội địa phương (tình huống giả định), xuất hiện bài đăng giật gân: "Khẩn cấp! Dịch bệnh lạ bùng phát làm chết hàng loạt chỉ sau 1 đêm, hãy chia sẻ ngay cho mọi người biết!" kèm hình ảnh có nhiều chi tiết bất thường nghi tạo bằng AI và đường dẫn bán một loại thuốc không nhãn mác được giới thiệu là "AI khuyên dùng hiệu quả 100%".`,
        decisionPoint: `Khi người thân định chia sẻ bài viết và đặt mua loại thuốc này, em cần thực hiện quy trình kiểm chứng và hỗ trợ như thế nào để vừa ngăn tin giả lan truyền vừa đảm bảo xử lí dịch bệnh đúng kĩ thuật?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) thực hiện 4 bước SIFT kiểm chứng bài đăng (ATM1), chỉ ra cách kiểm tra ảnh/khuyến nghị AI bằng nguồn độc lập trong 5 phút (ATM7) và mô phỏng thao tác lưu bằng chứng – báo cáo bài viết sai sự thật – kết nối hỗ trợ cho gia đình (ATM8).`,
        expectedBehavior: `Dừng lại không chia sẻ bài viết chưa kiểm chứng (ATM1); truy nguồn thông tin dịch bệnh trên cổng ${domainCtx.officialSource} và cơ quan thú y/BVTV địa phương; đối chiếu phác đồ với SGK thay vì tin lời quảng cáo gắn mác "AI khuyên dùng" (ATM7); chụp lại đường dẫn/tài khoản để báo cáo nền tảng và khuyến nghị người thân liên hệ cán bộ kĩ thuật địa phương, báo cơ quan chức năng nếu phát hiện lừa đảo quy mô lớn (ATM8).`,
        expectedEvidence: `Phiếu kiểm chứng tin dịch bệnh theo SIFT (ATM1); bản ghi kiểm chứng khuyến nghị AI bằng nguồn độc lập (ATM7); sơ đồ 3 mức xử lí & hỗ trợ cộng đồng khi gặp tin giả/lừa đảo thuốc (ATM8).`,
        teacherNote: `GV nhắc HS tuân thủ Luật An ninh mạng 116/2025/QH15: tuyệt đối không đăng tải hoặc chia sẻ thông tin sai sự thật về dịch bệnh gây hoang mang cộng đồng.`,
      },
      rubricLevels: buildStandardRubric(
        'ATM1, ATM7, ATM8',
        'áp dụng chuẩn SIFT và 4 bước kiểm chứng AI bằng nguồn chuyên môn độc lập để bác bỏ tin giả dịch bệnh, đồng thời mô tả đúng cách lưu bằng chứng và hỗ trợ cộng đồng 3 mức'
      ),
    };
  }

  // 6a. Bài Bảo vệ môi trường, chất thải, bảo vệ/suy thoái rừng & nguồn lợi thủy sản
  if (
    /bảo vệ môi trường|chất thải|bảo vệ đất|suy thoái.*rừng|bảo vệ và khai thác|quản lí và xử lí môi trường|bảo vệ nguồn lợi|khai thác nguồn lợi/i.test(
      titleLower
    )
  ) {
    return {
      themeLabel: 'Công dân số văn minh, chống bắt nạt mạng (active bystander) & truyền thông xanh đúng bản quyền',
      gradeFocusNote,
      integratedObjective: `Học sinh thực hành được ứng xử văn minh trên không gian mạng, sáng tạo nội dung số đúng bản quyền và biết tìm kiếm hỗ trợ theo 3 mức (2.5.NC1a, 2.5.NC1b, 3.1.NC1a, 3.3.NC1a, 2.2.NC1a); qua đó lan tỏa giải pháp bền vững của "${cleanTitle}"; cụ thể là phát huy vai trò người chứng kiến tích cực khi gặp công kích mạng, trích dẫn giấy phép Creative Commons và bảo vệ cộng đồng số an toàn (ATM2, ATM6, ATM8)${gradeLegalNote}.`,
      rationale: `Chủ đề bảo vệ môi trường, tài nguyên đất – rừng và nguồn lợi thủy sản gắn chặt với trách nhiệm công dân và hoạt động truyền thông xanh trên mạng xã hội, phù hợp tự nhiên để rèn ứng xử công dân số, phòng chống bắt nạt mạng (ATM2), bản quyền sản phẩm truyền thông (ATM6) và kênh báo cáo – hỗ trợ 3 mức (ATM8).`,
      items: [
        makeCyberItem(
          'ATM2',
          'Hoạt động 2',
          `Thực hành quy tắc ứng xử văn minh (netiquette) khi tranh luận khoa học về "${cleanTitle}"; nhận diện 5 hình thức bắt nạt mạng (quấy rối/đe dọa, phát tán tin sai/riêng tư, loại trừ công khai, giả mạo danh tính, tấn công hội đồng) và thực hành vai trò người chứng kiến tích cực (active bystander).`
        ),
        makeCyberItem(
          'ATM6',
          'Hoạt động 2 & 4',
          `Sáng tạo sản phẩm truyền thông xanh (poster/infographic/video ngắn) về "${cleanTitle}" trung thực, trích dẫn rõ nguồn số liệu – hình ảnh theo giấy phép Creative Commons (CC), không sao chép trái phép hoặc lan truyền thông tin môi trường sai lệch.`
        ),
        makeCyberItem(
          'ATM8',
          'Hoạt động 4',
          `Áp dụng phân loại sự cố 3 mức khi gặp hành vi công kích mạng hoặc nội dung cổ xúy phá hoại tài nguyên/môi trường: lưu bằng chứng đúng quy cách, báo cáo quản trị viên/GVCN/BGH, kết nối Tổng đài 111 khi có dấu hiệu xâm hại/bắt nạt nghiêm trọng và động viên, hỗ trợ bạn bè.`
        ),
      ],
      scenario: {
        title: `Chiến dịch truyền thông xanh "${cleanTitle}" & ứng xử của người chứng kiến tích cực khi gặp bắt nạt mạng`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM2, ATM6, ATM8 · Mã NC1: 2.5.NC1a, 2.5.NC1b, 3.3.NC1a, 2.2.NC1a, 4.3.NC1b`,
        context: `Một nhóm học sinh (giả định) thiết kế infographic tuyên truyền "${cleanTitle}" đăng trên trang câu lạc bộ môi trường của trường. Dưới bài đăng xuất hiện vài tài khoản ẩn danh bình luận chế giễu ngoại hình một bạn trong nhóm, ghép ảnh bôi nhọ và kêu gọi mọi người vào "tấn công hội đồng"; đồng thời có người nhắc nhóm chưa ghi nguồn 02 biểu đồ môi trường lấy từ báo mạng.`,
        decisionPoint: `Các thành viên khác trong lớp (người chứng kiến) nên hành động thế nào để bảo vệ bạn bị công kích mà không đổ thêm dầu vào lửa, và nhóm cần chỉnh sửa sản phẩm số ra sao cho đúng bản quyền?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) xác định hình thức bắt nạt mạng xuất hiện trong tình huống, đề xuất 03 hành động cụ thể của "người chứng kiến tích cực" (ATM2), bổ sung chuẩn trích dẫn nguồn/Creative Commons cho infographic (ATM6) và xác định mức độ sự cố (Mức 1/2/3) cùng chuỗi hỗ trợ phù hợp (ATM8).`,
        expectedBehavior: `Không đáp trả bằng lời lẽ xúc phạm và không chia sẻ lại ảnh bôi nhọ; nhắn tin riêng động viên bạn bị công kích, chụp lưu bằng chứng tài khoản/bình luận vi phạm (trừ trường hợp nhạy cảm dưới 18 tuổi thì không lưu/phát tán mà báo ngay), ẩn/chặn và báo cáo quản trị viên + GVCN + Tư vấn học đường/BGH (Mức 2, chuyển Mức 3 – Tổng đài 111/Công an 113 nếu đe dọa nghiêm trọng) (ATM2, ATM8); bổ sung trích dẫn nguồn gốc dữ liệu môi trường hợp lệ vào infographic (ATM6).`,
        expectedEvidence: `Kịch bản ứng xử người chứng kiến tích cực (ATM2); infographic truyền thông xanh có mục ghi nguồn/bản quyền CC đầy đủ (ATM6); sơ đồ chuỗi hỗ trợ sự cố 3 mức (ATM8).`,
        teacherNote: `GV nhấn mạnh nguyên tắc an toàn tâm lí: không đổ lỗi cho nạn nhân ("tại bạn đăng bài nên mới bị nói"); tôn trọng sự riêng tư nếu có HS muốn trao đổi riêng với GVCN hoặc phòng Tư vấn học đường.`,
      },
      rubricLevels: buildStandardRubric(
        'ATM2, ATM6, ATM8',
        'nhận diện đúng hình thức bắt nạt mạng, nêu được hành động hỗ trợ an toàn của người chứng kiến tích cực, trích dẫn đúng bản quyền CC và chọn đúng kênh hỗ trợ theo 3 mức sự cố'
      ),
    };
  }

  // 6b. Bài Đất trồng, giá thể, trồng & chăm sóc rừng, yêu cầu môi trường nuôi thủy sản
  if (
    /đất trồng|giá thể|trồng và chăm sóc rừng|sinh trưởng và phát triển của cây rừng|yêu cầu của môi trường nuôi/i.test(
      titleLower
    )
  ) {
    return {
      themeLabel: 'Đánh giá số liệu/biểu đồ môi trường theo SIFT, khảo sát ẩn danh & kiểm chứng AI',
      gradeFocusNote,
      integratedObjective: `Học sinh đánh giá được độ tin cậy của bảng số liệu/biểu đồ, thiết kế khảo sát thực địa ẩn danh và kiểm chứng kết quả AI trong 5 phút (1.2.NC1a, 1.3.NC1b, 4.2.NC1a, 6.2.NC1c); qua đó phân tích đúng đặc điểm khoa học của "${cleanTitle}"; cụ thể là phát hiện biểu đồ gây hiểu lầm, bảo vệ dữ liệu hộ dân khảo sát theo Luật 91/2025/QH15 và đối chiếu khuyến nghị AI bằng nguồn độc lập (ATM1, ATM3, ATM7)${gradeLegalNote}.`,
      rationale: `Bài học "${cleanTitle}" khai thác nhiều bảng số liệu, biểu đồ chỉ tiêu môi trường/sinh trưởng và hoạt động khảo sát điều kiện tự nhiên tại địa phương, phù hợp tích hợp đánh giá độ tin cậy số liệu (ATM1), biểu mẫu khảo sát ẩn danh (ATM3) và kiểm chứng AI (ATM7).`,
      items: [
        makeCyberItem(
          'ATM1',
          'Hoạt động 1 & 2',
          `Đánh giá độ tin cậy của bảng số liệu, biểu đồ chỉ tiêu (${cleanTitle}) theo quy trình SIFT; phát hiện lỗi biểu đồ cắt trục tung, thiếu đơn vị đo hoặc thiếu nguồn gốc gây hiểu lầm khi tra cứu trên mạng.`
        ),
        makeCyberItem(
          'ATM3',
          'Hoạt động 2 & 4',
          `Thiết kế phiếu khảo sát điều kiện sản xuất tại ${domainCtx.localPracticeExample} theo nguyên tắc tối thiểu hóa dữ liệu (Luật 91/2025/QH15): ẩn danh hộ dân, không thu thập họ tên đầy đủ, SĐT, CCCD hay định vị GPS nhà riêng khi không cần thiết.`
        ),
        makeCyberItem(
          'ATM7',
          'Hoạt động 2 & 4',
          `Thực hành kiểm chứng kết quả AI trong 5 phút khi nhờ AI phân tích ngưỡng pH/độ ẩm/ánh sáng/chỉ tiêu sinh trưởng của "${cleanTitle}": đối chiếu với SGK Công nghệ ${grade} và ${domainCtx.officialSource}, không dùng AI khác để kiểm chứng AI.`
        ),
      ],
      scenario: {
        title: `Kiểm chứng biểu đồ số liệu môi trường & thiết kế phiếu khảo sát ẩn danh cho "${cleanTitle}"`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM1, ATM3, ATM7 · Mã NC1: 1.2.NC1a, 1.3.NC1b, 4.2.NC1a, 6.2.NC1c`,
        context: `Chuẩn bị cho bài thuyết trình về "${cleanTitle}", một nhóm học sinh (giả định) tạo biểu mẫu khảo sát trực tuyến hỏi nông dân địa phương trong đó yêu cầu bắt buộc nhập "Họ tên, Số điện thoại, Địa chỉ nhà và Số CCCD"; đồng thời nhóm dùng AI sinh một bảng ngưỡng kĩ thuật nhưng không kiểm tra lại nguồn gốc và dự định ghi chú thích "Nguồn: AI".`,
        decisionPoint: `Nhóm cần lược bỏ những trường thông tin nào khỏi biểu mẫu khảo sát, và phải thực hiện 4 bước kiểm chứng số liệu AI ra sao trước khi trình chiếu trước lớp?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) chỉnh sửa biểu mẫu khảo sát thành dạng ẩn danh đúng Luật 91/2025/QH15 (ATM3), thực hành quy trình 5 phút kiểm chứng 02 thông số kĩ thuật do AI tạo ra bằng SGK (ATM7) và kiểm tra tiêu chí nguồn gốc – trục đơn vị trên biểu đồ tham khảo (ATM1).`,
        expectedBehavior: `Xóa các trường định danh không cần thiết (CCCD, SĐT, địa chỉ cụ thể), chỉ giữ thông số kĩ thuật gắn khu vực chung (ATM3); đối chiếu từng thông số AI sinh ra với SGK Công nghệ ${grade} và ${domainCtx.officialSource}, sửa sai lệch (ảo giác AI) và ghi trích dẫn nguồn gốc thực thay vì ghi "Nguồn: AI" (ATM1, ATM7).`,
        expectedEvidence: `Mẫu biểu mẫu khảo sát ẩn danh đã tối ưu (ATM3) và Bản ghi kiểm chứng thông số AI trong 5 phút có trích dẫn nguồn gốc độc lập (ATM1, ATM7).`,
        teacherNote: `GV nhắc HS khi tổng hợp số liệu khảo sát trên Google Forms/Sheets chỉ cấp quyền xem/chỉnh sửa trong phạm vi nhóm và GV, tuyệt đối không dán dữ liệu hộ dân vào công cụ AI công cộng.`,
      },
      rubricLevels: buildStandardRubric(
        'ATM1, ATM3, ATM7',
        'loại bỏ được các trường dữ liệu cá nhân thừa khỏi phiếu khảo sát, phát hiện sai lệch biểu đồ/số liệu theo SIFT và hoàn thành đủ 4 bước kiểm chứng AI bằng nguồn độc lập'
      ),
    };
  }

  // 7. Bài Phân bón & Thức ăn chăn nuôi / thủy sản
  if (/phân bón|thức ăn/i.test(titleLower)) {
    return {
      themeLabel: 'Phòng tránh lừa đảo vật tư trực tuyến (link/QR giả), bảo mật tài khoản & ứng phó sự cố',
      gradeFocusNote,
      integratedObjective: `Học sinh vận dụng được quy trình SIFT để kiểm chứng nguồn cung vật tư, thực hành 5 thói quen bảo mật tài khoản và mô phỏng quy trình ứng phó sự cố Nhận biết – Suy xét – Hành động (1.2.NC1a, 1.2.NC1b, 4.1.NC1a, 4.1.NC1c, 5.1.NC1a); qua đó sử dụng, bảo quản và lựa chọn đúng kĩ thuật trong "${cleanTitle}"; cụ thể là nhận diện quảng cáo phân bón/thức ăn giả, link thanh toán và mã QR lừa đảo (ATM1, ATM4, ATM7)${gradeLegalNote}.`,
      rationale: `Việc tra cứu nhãn mác, thành phần dinh dưỡng và đặt mua phân bón/thức ăn qua mạng xã hội hoặc sàn thương mại điện tử tiềm ẩn nhiều rủi ro hàng giả và lừa đảo chiếm đoạt tài khoản, rất phù hợp tích hợp SIFT (ATM1), an toàn tài khoản – ứng phó sự cố (ATM4) và kiểm chứng AI khi tư vấn liều lượng/khẩu phần (ATM7).`,
      items: [
        makeCyberItem(
          'ATM1',
          'Hoạt động 2',
          `Áp dụng 4 bước SIFT kiểm chứng nhãn mác, thành phần, hạn sử dụng và đơn vị công bố sản phẩm trong "${cleanTitle}" từ ${domainCtx.officialSource}; nhận diện quảng cáo giá rẻ bất thường, đánh giá ảo (seeding) và thủ đoạn thao túng cảm xúc.`
        ),
        makeCyberItem(
          'ATM4',
          'Hoạt động 3 & 4',
          `Thực hành bảo vệ tài khoản mua sắm/ngân hàng số (mật khẩu mạnh ≥12 kí tự, 2FA, tuyệt đối không cung cấp OTP, cảnh giác đường dẫn/mã QR thanh toán lạ); mô phỏng quy trình ứng phó sự cố Nhận biết – Suy xét – Hành động (dừng giao dịch, lưu bằng chứng, chặn – báo cáo, tìm hỗ trợ).`
        ),
        makeCyberItem(
          'ATM7',
          'Hoạt động 2 & 4',
          `Kiểm chứng bảng tính liều lượng/khẩu phần do AI đề xuất với tiêu chuẩn SGK Công nghệ ${grade} trong 5 phút; phát hiện sai lệch đơn vị hoặc khuyến cáo không phù hợp thực tế sản xuất.`
        ),
      ],
      scenario: {
        title: `Phòng tránh lừa đảo mua bán vật tư trực tuyến & quy trình ứng phó sự cố trong "${cleanTitle}"`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM1, ATM4, ATM7 · Mã NC1: 1.2.NC1a, 1.2.NC1b, 4.1.NC1a, 4.1.NC1c, 6.2.NC1c`,
        context: `Một tài khoản mạng xã hội (tình huống giả định) rao bán vật tư liên quan đến "${cleanTitle}" với giá rẻ hơn 55% thị trường, đăng hàng loạt bình luận khen ngợi giống hệt nhau và gửi một đường dẫn kèm mã QR thanh toán lạ yêu cầu nhập thông tin tài khoản ngân hàng cùng mã OTP để "nhận mã giảm giá và đặt cọc trước khi giao hàng".`,
        decisionPoint: `Làm thế nào để xác định rủi ro lừa đảo trước khi chuyển tiền, và nếu người mua lỡ bấm vào đường link lạ thì cần ứng phó khẩn cấp theo thứ tự các bước nào?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) chỉ ra tối thiểu 03 dấu hiệu lừa đảo trực tuyến theo tiêu chí SIFT (ATM1), xây dựng sơ đồ 4 bước ứng phó sự cố theo quy trình Nhận biết – Suy xét – Hành động (ATM4) và đối chiếu 01 khuyến nghị liều lượng/bảo quản do AI gợi ý với SGK (ATM7).`,
        expectedBehavior: `Kiểm tra nguồn gốc sản phẩm/người bán qua kênh chính thống và từ chối giao dịch qua link lạ (ATM1); tuyệt đối không nhập mật khẩu/mã OTP; nếu đã lỡ bấm link thì ngắt mạng, đổi mật khẩu mạnh ≥12 kí tự, bật 2FA, khóa thẻ/tài khoản qua tổng đài chính thức của ngân hàng, chụp lưu bằng chứng tin nhắn – số tài khoản – đường dẫn để báo cáo nền tảng và cơ quan công an (ATM4); kiểm chứng mọi khuyến nghị kĩ thuật từ AI bằng SGK (ATM7).`,
        expectedEvidence: `Phiếu phân tích dấu hiệu lừa đảo vật tư trực tuyến (ATM1); sơ đồ quy trình ứng phó sự cố & lưu bằng chứng hợp lệ (ATM4) và bản ghi kiểm chứng khuyến nghị AI (ATM7).`,
        teacherNote: `GV nhắc HS chia sẻ 5 thói quen bảo mật với người thân ở gia đình khi mua bán vật tư nông nghiệp trên mạng, đặc biệt quy tắc "không bao giờ đọc hoặc nhập mã OTP cho người khác".`,
      },
      rubricLevels: buildStandardRubric(
        'ATM1, ATM4, ATM7',
        'chỉ ra đúng các dấu hiệu lừa đảo mua bán trực tuyến theo SIFT, trình bày chuẩn quy trình ứng phó sự cố – bảo vệ mã OTP và kiểm chứng chính xác khuyến nghị AI với SGK'
      ),
    };
  }

  // 8. Bài Giống / Ứng dụng CNSH / Chế biến, bảo quản sản phẩm
  if (
    /giống|chế biến sản phẩm|bảo quản.*chế biến sản phẩm|ứng dụng công nghệ sinh học|ứng dụng công nghệ vi sinh/i.test(
      titleLower
    )
  ) {
    return {
      themeLabel: 'Kiểm chứng tin khoa học theo SIFT, bản quyền Creative Commons & dùng AI minh bạch',
      gradeFocusNote,
      integratedObjective: `Học sinh thực hiện được kiểm chứng thông tin khoa học theo SIFT, tôn trọng bản quyền số và sử dụng AI minh bạch có kiểm chứng trong 5 phút (1.1.NC1b, 1.2.NC1a, 3.1.NC1a, 3.3.NC1a, 6.2.NC1c, 6.3.NC1a); qua đó phân tích đúng quy trình kĩ thuật của "${cleanTitle}"; cụ thể là bác bỏ tin đồn thất thiệt về giống/CNSH/nông sản, trích dẫn nguồn theo Creative Commons và khai báo rõ phần có dùng AI (ATM1, ATM6, ATM7)${gradeLegalNote}.`,
      rationale: `Các chủ đề về chọn tạo giống, công nghệ sinh học và bảo quản – chế biến sản phẩm thường xuyên xuất hiện tin đồn sai lệch trên mạng xã hội và đòi hỏi HS tạo sản phẩm số giới thiệu quy trình, rất phù hợp tích hợp SIFT (ATM1), bản quyền sáng tạo nội dung số (ATM6) và dùng AI an toàn – minh bạch (ATM7).`,
      items: [
        makeCyberItem(
          'ATM1',
          'Hoạt động 1 & 2',
          `Áp dụng quy trình 4 bước SIFT để kiểm chứng thông tin khoa học về "${cleanTitle}" từ ${domainCtx.officialSource}; nhận diện video giật gân, tin đồn thất thiệt thao túng cảm xúc người tiêu dùng về nông sản chế biến hoặc giống ứng dụng công nghệ sinh học.`
        ),
        makeCyberItem(
          'ATM6',
          'Hoạt động 2 & 4',
          `Thiết kế sản phẩm số (sơ đồ quy trình, poster, video ngắn) giới thiệu "${cleanTitle}" trung thực, tuân thủ bản quyền và giấy phép Creative Commons (CC), ghi rõ nguồn ảnh/dữ liệu khoa học và không phát tán nội dung gây hại.`
        ),
        makeCyberItem(
          'ATM7',
          'Hoạt động 2 & 4',
          `Thực hành dùng AI hỗ trợ tóm tắt quy trình "${cleanTitle}" theo 4 bước kiểm chứng trong 5 phút: đối chiếu nguồn độc lập (SGK, tài liệu viện nghiên cứu), sửa lỗi ảo giác AI, ghi nguồn gốc thực và khai báo minh bạch mục "Cách sử dụng AI hỗ trợ" (Luật AI 134/2025/QH15).`
        ),
      ],
      scenario: {
        title: `Bác bỏ tin đồn thất thiệt về "${cleanTitle}" & minh bạch bản quyền – sử dụng AI`,
        appliedScope: `Công nghệ Lớp ${grade} · ATM1, ATM6, ATM7 · Mã NC1: 1.2.NC1a, 3.1.NC1a, 3.3.NC1a, 6.2.NC1c, 6.3.NC1a`,
        context: `Một video ngắn lan truyền nhanh trên mạng (tình huống giả định) đưa thông tin sai lệch gây hoang mang về sản phẩm áp dụng "${cleanTitle}" khiến người tiêu dùng e ngại; đồng thời một nhóm HS được giao thiết kế poster truyền thông đính chính bằng kiến thức SGK nhưng một bạn định để AI viết trọn nội dung và tải ảnh không rõ bản quyền trên mạng mà không ghi nguồn.`,
        decisionPoint: `Nhóm cần kiểm chứng thông tin khoa học theo các bước nào để phản bác tin đồn thuyết phục, và phải xử lí hình ảnh cũng như phần nội dung có dùng AI ra sao để đảm bảo liêm chính học thuật?`,
        groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) thực hành 4 bước SIFT kiểm chứng tuyên bố trong video (ATM1), chọn ảnh/học liệu có giấy phép hợp lệ kèm dòng ghi nguồn chuẩn Creative Commons (ATM6) và lập mục "Khai báo sử dụng AI & Bản ghi kiểm chứng 5 phút" trên sản phẩm (ATM7).`,
        expectedBehavior: `Dừng chia sẻ video tin đồn, truy nguyên nguồn khoa học từ SGK và viện nghiên cứu/Bộ NN&PTNT (ATM1); chỉ dùng ảnh tự chụp (không lộ mặt người khi chưa xin phép) hoặc ảnh nguồn mở CC có ghi tác giả – nguồn gốc (ATM6); sử dụng AI như công cụ gợi ý dàn ý, tự biên tập kiểm chứng từng chi tiết bằng nguồn độc lập và ghi rõ phạm vi đã dùng AI (ATM7).`,
        expectedEvidence: `Phiếu kiểm chứng tin đồn theo SIFT (ATM1); poster/infographic có trích dẫn nguồn CC hợp lệ (ATM6) và Bản ghi kiểm chứng AI 5 phút kèm dòng khai báo minh bạch AI (ATM7).`,
        teacherNote: `GV nhắc HS hiểu đúng tinh thần liêm chính học thuật: sử dụng AI minh bạch và có kiểm chứng là kĩ năng học tập tích cực, còn sao chép nguyên văn không kiểm chứng là lạm dụng AI.`,
      },
      rubricLevels: buildStandardRubric(
        'ATM1, ATM6, ATM7',
        'áp dụng chuẩn SIFT đối chiếu nguồn khoa học, ghi đúng trích dẫn bản quyền Creative Commons và khai báo minh bạch phần hỗ trợ của AI kèm bản ghi kiểm chứng độc lập'
      ),
    };
  }

  // 9. Bài Đặc điểm đối tượng, phương thức sản xuất, chuồng nuôi & kĩ thuật nuôi dưỡng – chăm sóc
  return {
    themeLabel: 'Hợp tác nhóm trực tuyến văn minh (netiquette), phân quyền dữ liệu & cân bằng sức khỏe số',
    gradeFocusNote,
    integratedObjective: `Học sinh thực hiện được giao tiếp – hợp tác văn minh trên nền tảng số, quản lí quyền riêng tư tài liệu nhóm và duy trì thói quen cân bằng đời sống số (2.1.NC1a, 2.4.NC1a, 2.5.NC1a, 4.2.NC1b, 4.3.NC1a); qua đó hệ thống hóa và vận dụng đúng quy trình kĩ thuật của "${cleanTitle}"; cụ thể là phản biện nhóm tôn trọng nhau, phân quyền chia sẻ tài liệu hợp lí và kiểm soát thời gian dùng thiết bị số khi tự học (ATM2, ATM3, ATM5)${gradeLegalNote}.`,
    rationale: `Bài học "${cleanTitle}" tổ chức nhiều hoạt động thảo luận 8 nhóm trên phiếu học tập số (Google Docs/Padlet) và tra cứu tài liệu tại nhà, rất phù hợp tích hợp văn hóa giao tiếp – phản biện văn minh (ATM2), quản lí quyền riêng tư tài liệu nhóm (ATM3) và tự điều chỉnh thời gian màn hình/sức khỏe số (ATM5).`,
    items: [
      makeCyberItem(
        'ATM2',
        'Hoạt động 2 & 3',
        `Tuân thủ quy tắc ứng xử văn minh (netiquette) khi thảo luận, góp ý và chấm chéo sản phẩm của 8 nhóm trên Google Docs/Padlet/nhóm lớp: phản biện dựa trên dẫn chứng khoa học của "${cleanTitle}", không chế giễu, không loại trừ công khai hay bình luận công kích cá nhân.`
      ),
      makeCyberItem(
        'ATM3',
        'Hoạt động 2',
        `Thiết lập quyền truy cập hợp lí cho thư mục và phiếu học tập số của nhóm (chỉ cấp quyền chỉnh sửa cho thành viên nhóm và GV); không đưa thông tin riêng tư của thành viên hoặc hình ảnh trang trại gia đình lên bài nộp công khai khi chưa có sự đồng ý (Luật 91/2025/QH15).`
      ),
      makeCyberItem(
        'ATM5',
        'Hoạt động 4',
        `Chủ động quản lí thời gian sử dụng thiết bị số khi tự học và chuẩn bị bài "${cleanTitle}" ở nhà; nhận diện cơ chế cuốn hút của thông báo mạng xã hội/trò chơi để duy trì chế độ nghỉ mắt, vận động và ngủ đủ giấc.`
      ),
    ],
    scenario: {
      title: `Hợp tác trực tuyến an toàn, văn minh & giữ cân bằng sức khỏe số khi làm dự án "${cleanTitle}"`,
      appliedScope: `Công nghệ Lớp ${grade} · ATM2, ATM3, ATM5 · Mã NC1: 2.4.NC1a, 2.5.NC1a, 4.2.NC1b, 4.3.NC1a`,
      context: `Khi chuẩn bị sản phẩm nhóm cho bài "${cleanTitle}" vào buổi tối (tình huống giả định), một thành viên gửi đường link Google Docs ở chế độ công khai cho mọi người đều sửa được khiến tệp bị người lạ xóa nội dung; một vài bạn trong nhóm chat nóng nảy nhắn tin trách móc nặng nề, đồng thời cả nhóm nhắn tin tranh cãi đến gần 1 giờ sáng gây mệt mỏi hôm sau.`,
      decisionPoint: `Nhóm trưởng và các thành viên cần điều chỉnh quy ước làm việc trực tuyến như thế nào để khôi phục tài liệu an toàn, giữ giao tiếp văn minh và bảo vệ sức khỏe số cho cả nhóm?`,
      groupTask: `8 nhóm (Nhóm 1 – Nhóm 8) xây dựng "Bộ quy ước 3 điều hợp tác số an toàn" gồm: quy tắc phân quyền & khôi phục lịch sử phiên bản tệp (ATM3), quy tắc phản biện văn minh không công kích cá nhân (ATM2) và khung giờ trao đổi bài hợp lí trước giờ nghỉ tối (ATM5).`,
      expectedBehavior: `Khôi phục bản lưu từ Lịch sử phiên bản (Version History) và đổi ngay phân quyền tệp về phạm vi thành viên nhóm + GV (ATM3); trao đổi bằng ngôn từ tôn trọng, tập trung giải pháp thay vì đổ lỗi cá nhân (ATM2); thống nhất khung giờ làm việc nhóm trực tuyến (kết thúc trước 21h30–22h00, không dùng điện thoại sát giờ ngủ) để bảo vệ sức khỏe thể chất và tinh thần (ATM5).`,
      expectedEvidence: `Bộ quy ước 3 điều hợp tác số an toàn của 8 nhóm (ATM2, ATM3, ATM5) và minh chứng phân quyền hợp lệ trên Phiếu học tập trực tuyến của nhóm.`,
      teacherNote: `GV khuyến khích HS thực hành ngay quy ước này trong suốt chương học; nếu có mâu thuẫn căng thẳng hoặc dấu hiệu công kích kéo dài trong nhóm chat, HS báo ngay cho GVBM/GVCN (Mức 1–2) để được hỗ trợ kịp thời.`,
    },
    rubricLevels: buildStandardRubric(
      'ATM2, ATM3, ATM5',
      'giao tiếp phản biện văn minh trên công cụ cộng tác số, phân quyền chia sẻ tài liệu đúng phạm vi lớp/nhóm và đề xuất được quy ước bảo vệ sức khỏe số thiết thực'
    ),
  };
}
