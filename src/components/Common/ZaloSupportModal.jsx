import React from 'react';
import { ExternalLink, PhoneCall } from 'lucide-react';
import { Modal } from './Modal';

export function ZaloSupportModal({ isOpen, onClose, contact }) {
  const { phone, zaloUrl, zaloQrUrl } = contact || {};

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Hỗ trợ qua Zalo" maxWidth="max-w-md">
      <div className="grid gap-4">
        {zaloQrUrl && (
          <figure className="grid justify-items-center gap-3 rounded-xl bg-pastel-50 p-4 text-center">
            <a href={zaloQrUrl} target="_blank" rel="noreferrer" className="rounded-lg focus-visible:ring-2 focus-visible:ring-pastel-600">
              <img src={zaloQrUrl} alt="Mã QR hỗ trợ Zalo" className="size-40 rounded-lg object-contain" />
            </a>
            <figcaption className="text-sm text-slate-600">Quét mã bằng ứng dụng Zalo hoặc mở ảnh để xem rõ hơn.</figcaption>
          </figure>
        )}
        {zaloUrl && (
          <a href={zaloUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-pastel-700 px-4 text-sm font-semibold text-white hover:bg-pastel-600 focus-visible:ring-2 focus-visible:ring-pastel-600">
            <ExternalLink size={16} aria-hidden="true" /> Mở Zalo
          </a>
        )}
        {phone && (
          <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-pastel-200 px-4 text-sm font-semibold text-pastel-700 hover:bg-pastel-50 focus-visible:ring-2 focus-visible:ring-pastel-600">
            <PhoneCall size={16} aria-hidden="true" /> Gọi hỗ trợ {phone}
          </a>
        )}
        {!zaloQrUrl && !zaloUrl && !phone && (
          <p role="status" className="text-sm text-slate-600">Thông tin hỗ trợ hiện chưa khả dụng.</p>
        )}
      </div>
    </Modal>
  );
}
