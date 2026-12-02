import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  label?: string;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  label = 'ติดตั้งแอปไว้หน้าจอมือถือ',
  className,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          className ||
          'inline-flex items-center justify-center gap-2 rounded-full border border-[#d6d3cc] bg-[#ffffff] px-4 py-2.5 text-xs font-semibold text-[#252622] hover:bg-[#eae6df] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isInstalled ? (
          <CheckCircle2 className="h-4 w-4 text-[#28633c] shrink-0" />
        ) : (
          <Download className="h-4 w-4 shrink-0" />
        )}
        <span>{isInstalled ? 'ติดตั้งแอปบนเครื่องแล้ว' : label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#252622]/45 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-[1.75rem] border border-[#d6d3cc] bg-[#ffffff] p-6 text-[#252622] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#dcecf2] text-[#252622]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="pwa-install-title" className="text-base font-bold leading-snug">
                    ติดตั้ง Game Arena ไว้หน้าจอมือถือ
                  </h3>
                  <p className="text-xs text-[#62635d]">
                    เปิดเล่นเต็มจอได้ทันทีเหมือนแอปบนเครื่อง
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-full p-1.5 text-[#62635d] hover:bg-[#eae6df] cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              {isIOS ? (
                <div className="rounded-2xl bg-[#eae6df]/70 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#252622]">
                    <Share className="h-3.5 w-3.5" />
                    สำหรับ iPhone / iPad (Safari)
                  </div>
                  <ol className="space-y-1.5 text-xs text-[#252622] list-decimal list-inside leading-relaxed">
                    <li>
                      แตะปุ่ม <strong>Share</strong> (ไอคอนสี่เหลี่ยมลูกศรชี้ขึ้น) ที่แถบด้านล่าง
                    </li>
                    <li>
                      เลื่อนลงแล้วเลือก <strong>Add to Home Screen</strong> (เพิ่มไปยังหน้าจอโฮม)
                    </li>
                    <li>
                      แตะ <strong>Add</strong> (เพิ่ม) เพื่อบันทึกไอคอนแอป
                    </li>
                  </ol>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-[#deebda]/70 p-4 space-y-1.5">
                    <div className="text-xs font-bold text-[#252622]">
                      สำหรับ Android (Chrome)
                    </div>
                    <ol className="space-y-1 text-xs text-[#252622] list-decimal list-inside leading-relaxed">
                      <li>แตะปุ่มเมนู <strong>⋮</strong> มุมขวาบนของเบราว์เซอร์</li>
                      <li>เลือก <strong>Install app</strong> หรือ <strong>Add to Home screen</strong></li>
                      <li>กดยืนยัน <strong>Install</strong></li>
                    </ol>
                  </div>
                  <div className="rounded-2xl bg-[#eae6df]/70 p-4 space-y-1.5">
                    <div className="text-xs font-bold text-[#252622]">
                      สำหรับ iPhone / iPad (Safari)
                    </div>
                    <ol className="space-y-1 text-xs text-[#252622] list-decimal list-inside leading-relaxed">
                      <li>แตะปุ่ม <strong>Share</strong> ที่แถบด้านล่าง</li>
                      <li>เลือก <strong>Add to Home Screen</strong> แล้วกด <strong>Add</strong></li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-full bg-[#ffd05a] py-2.5 text-sm font-bold text-[#30280e] hover:shadow-[inset_0_0_0_2px_#30280e] transition-shadow cursor-pointer"
            >
              เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border border-[#d6d3cc] bg-[#ffd05a] px-4 py-2 text-xs font-bold text-[#30280e] shadow-lg">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>ขาดการเชื่อมต่ออินเทอร์เน็ต — ระบบจะต่อห้องเดิมอัตโนมัติเมื่อสัญญาณกลับมา</span>
    </div>
  );
};
