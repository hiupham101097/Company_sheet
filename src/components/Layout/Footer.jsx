import React, { useState } from 'react';
import {
  PhoneCall,
  Mail,
  MessageCircle,
  HelpCircle,
  ExternalLink
} from 'lucide-react';
import { ZaloSupportModal } from '../Common/ZaloSupportModal';

export function Footer({
  brandName,
  companyName,
  licenseInfo,
  onOpenUpgrade,
  onNavigate,
  onOpenZalo,
  userRole = 'STAFF'
}) {
  const [internalZaloOpen, setInternalZaloOpen] = useState(false);
  const handleOpenZaloModal = () => {
    if (onOpenZalo) {
      onOpenZalo();
    } else {
      setInternalZaloOpen(true);
    }
  };

  const currentYear = new Date().getFullYear();
  const hotline = '0394264400';
  const hotlineNumberOnly = '0394264400';
  const supportEmail = 'support@omniassets.ryug.id.vn';

  return (
    <footer className="mt-auto border-t border-pastel-200/80 bg-white px-4 py-3 text-xs text-slate-600 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-2 md:justify-between">
        
        {/* Bên trái: Logo nhỏ, Thương hiệu, Bản quyền & Trực tuyến */}
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-slate-500">
          <div className="flex items-center gap-1.5 font-bold text-slate-800">
            <img src="/logo.png" alt="OMNI ASSETS" className="w-4 h-4 object-contain shrink-0" />
            <span>{brandName || 'OMNI ASSETS'}</span>
          </div>
          <span className="text-slate-300">•</span>
          <span>© {currentYear}</span>
        </div>

        {/* Bên phải: Các nút liên hệ & hỗ trợ khẩn cấp nhỏ gọn (pills) */}
        <div className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
          {/* Hotline khẩn cấp 24/7 */}
          <a
            href={`tel:${hotlineNumberOnly}`}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md font-medium text-slate-700 hover:text-pastel-700 hover:underline focus-visible:ring-2 focus-visible:ring-pastel-600"
            title="Gọi hotline hỗ trợ khẩn cấp 24/7"
          >
            <PhoneCall size={12} className="shrink-0 text-pastel-700" />
            <span>Hotline <span className="font-mono">{hotline}</span></span>
          </a>

          {/* Zalo QR 24/7 */}
          <button
            type="button"
            onClick={handleOpenZaloModal}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md font-medium text-slate-700 hover:text-pastel-700 hover:underline focus-visible:ring-2 focus-visible:ring-pastel-600"
            title="Quét mã QR kết nối Zalo hỗ trợ 24/7"
          >
            <MessageCircle size={12} className="shrink-0 text-pastel-700" />
            <span>Zalo</span>
          </button>

          {/* Email hỗ trợ */}
          <a
            href={`mailto:${supportEmail}`}
            className="hidden min-h-8 items-center gap-1.5 rounded-md font-medium text-slate-700 hover:text-pastel-700 hover:underline focus-visible:ring-2 focus-visible:ring-pastel-600 md:inline-flex"
            title="Gửi email hỗ trợ kỹ thuật"
          >
            <Mail size={12} className="text-slate-500 shrink-0" />
            <span>{supportEmail}</span>
          </a>

          {/* Gửi yêu cầu hỗ trợ (Ticket) */}
          <button
            type="button"
            onClick={() => {
              if (onNavigate) {
                onNavigate(userRole === 'SUPER_ADMIN' ? 'support-desk' : 'settings');
              }
            }}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md font-medium text-slate-700 hover:text-pastel-700 hover:underline focus-visible:ring-2 focus-visible:ring-pastel-600"
            title="Mở hòm thư gửi phiếu yêu cầu hỗ trợ"
          >
            <HelpCircle size={12} className="shrink-0" />
            <span>Gửi Yêu Cầu</span>
          </button>
        </div>

      </div>

      {/* Zalo QR Support Modal */}
      <ZaloSupportModal
        isOpen={internalZaloOpen}
        onClose={() => setInternalZaloOpen(false)}
      />
    </footer>
  );
}
