import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

/**
 * Modal dialog bersama.
 * Di-render lewat portal ke <body> agar positioning `fixed` selalu relatif
 * ke viewport — tidak terpengaruh ancestor ber-transform (mis. animasi
 * masuk halaman), yang sebelumnya membuat kartu modal tidak presisi di
 * tengah. Kelas `app-content` pada backdrop mempertahankan harmonisasi
 * dark-glass untuk panel dan isi modal.
 */
export default function Modal({ open, title, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && onClose) onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose && onClose(); }}
      className="modal-backdrop app-content fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Dialog'}
        className="modal-panel glass-light flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[24px] sm:rounded-[24px]"
      >
        {title && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/70 px-5 py-4">
            <h2 className="min-w-0 text-base font-bold text-slate-800">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="icon-btn shrink-0">
              <i className="bx bx-x text-xl leading-none"></i>
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200/70 bg-slate-50/70 px-5 py-4 backdrop-blur-xl">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
