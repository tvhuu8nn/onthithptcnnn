import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, X, Download, Copy, Check, ExternalLink } from 'lucide-react';
import { ExternalExamItem } from '../data/provincialAndOfficialExams';

interface AssignSupabaseDocQRModalProps {
  isOpen: boolean;
  onClose: () => void;
  exam: ExternalExamItem | null;
}

export const AssignSupabaseDocQRModal: React.FC<AssignSupabaseDocQRModalProps> = ({
  isOpen,
  onClose,
  exam,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloadedQr, setDownloadedQr] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !exam) return null;

  const docId = (exam.id as string).includes('_') ? (exam.id as string).split('_')[1] : exam.id;
  const shareUrl = `${window.location.origin}${window.location.pathname}?supabaseDocId=${encodeURIComponent(docId)}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // fallback
    }
  };

  const handleDownloadQr = () => {
    const svgEl = qrRef.current?.querySelector('svg');
    if (!svgEl) return;
    try {
      const svgData = new XMLSerializer().serializeToString(svgEl);
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.onload = () => {
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 300, 300);
          ctx.drawImage(img, 25, 25, 250, 250);
        }
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `QR_Tai_lieu_${docId}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setDownloadedQr(true);
        setTimeout(() => setDownloadedQr(false), 2500);
      };
      img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-white/15 border border-white/20 text-amber-300 shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-extrabold truncate">Mã QR / Giao Tài Liệu Supabase</h3>
              <p className="text-xs text-emerald-100 truncate">Học sinh quét mã để làm bài trực tuyến &amp; xem tệp gốc 24/7</p>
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
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-900 line-clamp-2">{exam.title}</h4>
            <p className="text-xs text-slate-500">
              Người đăng: <strong className="text-emerald-800">{exam.uploadedByFullName || exam.uploadedBy || 'Giáo viên'}</strong>
            </p>
          </div>

          <div
            ref={qrRef}
            className="bg-white p-4 rounded-2xl border-2 border-emerald-500 shadow-md inline-block mx-auto"
          >
            <QRCodeSVG value={shareUrl} size={220} level="M" marginSize={2} bgColor="#ffffff" fgColor="#064e3b" />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-700 select-all"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shrink-0 flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-amber-300" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Sao chép link</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {downloadedQr ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-700" />
                    <span>Đã tải ảnh QR</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Tải ảnh QR</span>
                  </>
                )}
              </button>

              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-4 h-4 text-teal-700" />
                <span>Mở liên kết</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
