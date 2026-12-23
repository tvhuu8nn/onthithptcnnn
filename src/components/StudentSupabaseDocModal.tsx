import React, { useEffect, useState } from 'react';
import { FileText, Download, ExternalLink, X, ShieldCheck, Loader2, Play } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Exam, GradeLevel, SubjectDomain, CognitiveLevel } from '../types/exam';
import { parseUserUploadedExamContent } from '../data/provincialAndOfficialExams';

interface StudentSupabaseDocModalProps {
  docId: string;
  onClose: () => void;
  onStartOnlineExam: (
    exam: Exam,
    teacherInfo?: { username?: string; fullName?: string }
  ) => void;
}

export const StudentSupabaseDocModal: React.FC<StudentSupabaseDocModalProps> = ({
  docId,
  onClose,
  onStartOnlineExam,
}) => {
  const [docData, setDocData] = useState<any | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadDoc() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const { data, error } = await supabase.from('documents').select('*').eq('id', docId).single();
        if (error || !data) {
          throw new Error(error?.message || 'Không tìm thấy tài liệu trên hệ thống Supabase.');
        }
        if (cancelled) return;
        setDocData(data);

        if (data.file_path && data.file_path !== 'text_only') {
          const { data: urlData, error: urlError } = await supabase.storage
            .from('tailieu')
            .createSignedUrl(data.file_path, 3600);
          if (!urlError && urlData?.signedUrl) {
            if (!cancelled) setSignedUrl(urlData.signedUrl);
          }
        }
      } catch (err: any) {
        if (!cancelled) setErrorMsg(err?.message || 'Lỗi khi tải thông tin tài liệu từ Supabase.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (docId) {
      loadDoc();
    }
    return () => {
      cancelled = true;
    };
  }, [docId]);

  const handleStartExam = () => {
    if (!docData) return;
    const rawText = docData.content || docData.raw_text || docData.title || '';
    const parsed = parseUserUploadedExamContent(rawText, {
      code: docData.exam_code || `SBD${docData.id}`,
      title: docData.title,
    });

    const examObj: Exam = {
      id: `supabase-exam-${docData.id}`,
      code: docData.exam_code || `SBD${docData.id}`,
      title: docData.title,
      description: docData.description || `Đề thi trực tuyến từ tài liệu Supabase (${docData.uploader_name || docData.uploader_username})`,
      durationMinutes: docData.duration || 50,
      partI: parsed.partI.length > 0 ? parsed.partI : [
        {
          id: 'p1_1',
          number: 1,
          grade: '12' as GradeLevel,
          domain: 'crop' as SubjectDomain,
          level: 'NB' as CognitiveLevel,
          question: `Câu hỏi ôn tập từ tài liệu: ${docData.title}. (Học sinh xem tệp gốc đính kèm để làm bài chi tiết).`,
          options: {
            A: 'Đáp án A',
            B: 'Đáp án B',
            C: 'Đáp án C',
            D: 'Đáp án D',
          },
          correctAnswer: 'A',
          explanation: 'Xem chi tiết trong tệp gốc đính kèm của giáo viên.',
        }
      ],
      partII: parsed.partII,
      ...(parsed.partIII && parsed.partIII.length > 0 ? { partIII: parsed.partIII } : {}),
    };

    onStartOnlineExam(examObj, {
      username: docData.uploader_username || undefined,
      fullName: docData.uploader_name || docData.uploader_username || undefined,
    });
  };

  const handleDownloadFile = async () => {
    if (!signedUrl) return;
    try {
      const res = await fetch(signedUrl);
      if (!res.ok) throw new Error('Không thể tải tệp từ kho lưu trữ.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const rawName = docData?.file_path ? docData.file_path.split('/').pop()?.replace(/^\d+_/, '') : 'tailieu.docx';
      const fileName = rawName.replace(/\.doc$/i, '.docx');
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2500);
    } catch (err: any) {
      alert('Không thể tải tệp: ' + (err?.message || 'Lỗi mạng'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-white/15 border border-white/20 text-emerald-100 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold truncate">Giao Diện Làm Bài Trực Tuyến (Supabase)</h3>
              <p className="text-xs text-emerald-100 truncate">Hệ thống học tập &amp; luyện đề 24/7</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-center">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 text-emerald-700 animate-spin" />
              <p className="text-xs font-semibold text-slate-600">Đang tải đề thi từ Supabase...</p>
            </div>
          ) : errorMsg ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
              <p className="font-bold">Không thể mở đề thi</p>
              <p>{errorMsg}</p>
            </div>
          ) : docData ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5 text-left">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-200/70 text-emerald-900 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-800" />
                  <span>Đề thi chính thức nguyên bản 100%</span>
                </div>
                <h4 className="text-base font-extrabold text-slate-900">{docData.title}</h4>
                <p className="text-xs text-slate-600">
                  Giáo viên giao đề: <strong className="text-emerald-900">{docData.uploader_name || docData.uploader_username}</strong>
                </p>
              </div>

              {/* Nút vào giao diện làm bài trực tuyến nổi bật */}
              <button
                type="button"
                onClick={handleStartExam}
                className="w-full py-3.5 px-5 bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-extrabold rounded-xl shadow-md flex items-center justify-center gap-2 text-sm transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current text-amber-300" />
                <span>Vào Giao Diện Làm Bài Trực Tuyến Ngay</span>
              </button>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-[11px] text-slate-500 font-medium">Hoặc xem/tải tệp gốc đính kèm:</p>
                {signedUrl ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <a
                      href={signedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 text-emerald-700" />
                      <span>Xem Tệp Trực Tuyến</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleDownloadFile}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-sky-700" />
                      <span>Tải Tệp Gốc Về Máy</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Tài liệu này không có tệp đính kèm nhị phân trên Supabase Storage.</p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
