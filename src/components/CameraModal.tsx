import React, { useEffect, useRef, useState } from 'react';
import { Camera, Sparkles, Sun, X } from 'lucide-react';

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (canvas: HTMLCanvasElement) => void;
}

export const CameraModal: React.FC<CameraModalProps> = ({ open, onClose, onCapture }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setError(null);

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        setError('无法访问摄像头，请检查浏览器相机权限或直接上传本地人像照片。');
      });

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open]);

  if (!open) return null;

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    // Mirror horizontally to match natural selfie orientation
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    onCapture(canvas);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden border border-[#EAE2DD]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EAE2DD]">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-[#9E2A3B]" />
            <h3 className="text-sm font-semibold text-[#1C1817]">即时自拍试色</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6E625F] hover:bg-[#F6F1EE]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lighting & makeup reminder banner for accurate lip color try-on */}
        <div
          data-testid="camera-lighting-reminder"
          className="space-y-1.5 bg-amber-50 border-b border-amber-200/80 px-4 py-2.5 text-[11px] leading-snug text-amber-900"
        >
          <div className="flex items-start gap-2">
            <Sun className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              <strong className="font-semibold">拍照打光提醒：</strong>
              请尽量面向自然光或开启正面补光，避免背光与嘴唇阴影影响试色效果。
            </span>
          </div>
          <div data-testid="camera-makeup-reminder" className="flex items-start gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#9E2A3B] mt-0.5" />
            <span>
              <strong className="font-semibold">妆造搭配提醒：</strong>
              可以化妆拍摄，以选择适合自己妆造的口红。
            </span>
          </div>
        </div>

        <div className="relative bg-[#1C1817] aspect-[4/3] flex items-center justify-center overflow-hidden">
          {error ? (
            <p className="px-6 text-center text-xs text-white/85 leading-relaxed">{error}</p>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover -scale-x-100"
              />
              {/* Soft oval guide */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-64 w-48 rounded-[50%] border-2 border-dashed border-white/55 shadow-[0_0_0_9999px_rgba(0,0,0,0.22)]" />
              </div>
              <span className="pointer-events-none absolute bottom-3 rounded-full bg-black/55 px-3 py-1 text-[11px] text-white/95">
                尽量正面打光 · 避免嘴唇阴影 · 面部正对镜头
              </span>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-[#FAF7F5]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#EAE2DD] bg-white px-4 py-2 text-xs font-medium text-[#4E4441] hover:bg-[#F6F1EE]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={Boolean(error)}
            onClick={handleCapture}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E2A3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#821E2D] disabled:opacity-40"
          >
            <Camera className="h-3.5 w-3.5" />
            拍照并开始试色
          </button>
        </div>
      </div>
    </div>
  );
};
