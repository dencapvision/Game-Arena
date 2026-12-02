import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" />
        ติดตั้งแอป
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          เพิ่มลงหน้าจอโฮม
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#121A2B] p-6 text-slate-100 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">ติดตั้ง Game Arena บน iPhone</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 cursor-pointer"
                  aria-label="ปิด"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-slate-300 list-decimal list-inside">
                <li>แตะปุ่ม <strong>Share</strong> (ลูกศรชี้ขึ้น) ที่แถบด้านล่างของ Safari</li>
                <li>เลื่อนลงแล้วเลือก <strong>Add to Home Screen</strong></li>
                <li>แตะ <strong>Add</strong> เพื่อเปิดเล่นเต็มจอเหมือนแอปเนทีฟ</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full rounded-xl bg-[#00E5FF] py-2.5 text-sm font-bold text-[#090D16] cursor-pointer"
              >
                เข้าใจแล้ว
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#FFB703] px-3.5 py-2 text-xs font-bold text-[#090D16] shadow-lg">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>ขาดการเชื่อมต่ออินเทอร์เน็ต — ระบบจะต่อห้องเดิมอัตโนมัติเมื่อสัญญาณกลับมา</span>
    </div>
  );
};
