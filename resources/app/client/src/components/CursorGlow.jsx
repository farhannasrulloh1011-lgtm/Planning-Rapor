import React, { useEffect, useRef, useState } from 'react';

/**
 * Cahaya kursor ambient untuk shell dark-glass.
 *
 * Bukan pengganti kursor sistem: hanya spotlight indigo lembut + ring tipis
 * yang mengikuti mouse dengan interpolasi (lerp) per frame, memberi rasa
 * "sinar menyapu kaca" saat berpindah antar elemen.
 *
 * Nonaktif otomatis untuk:
 *  - perangkat sentuh / pointer kasar (tidak ada mouse),
 *  - pengguna yang meminta reduced motion di sistem operasi,
 *  - sebelum mouse pertama kali bergerak (tidak ada glow menggantung).
 * Seluruh lapisan pointer-events-none dan disembunyikan saat print.
 */
export default function CursorGlow() {
  const spotRef = useRef(null);
  const ringRef = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (fine && !reduced) setEnabled(true);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const spot = spotRef.current;
    const ring = ringRef.current;
    if (!spot || !ring) return undefined;

    const SPOT_HALF = 210; // setengah dari 420px
    const RING_HALF = 56; // setengah dari 112px
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
    const spotPos = { ...target };
    const ringPos = { ...target };
    let raf = 0;
    let seen = false;

    const show = () => { spot.style.opacity = '1'; ring.style.opacity = '1'; };
    const hide = () => { spot.style.opacity = '0'; ring.style.opacity = '0'; };

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!seen) {
        seen = true;
        spotPos.x = target.x; spotPos.y = target.y;
        ringPos.x = target.x; ringPos.y = target.y;
        show();
      }
    };
    const onLeave = () => hide();
    const onEnter = () => { if (seen) show(); };

    const tick = () => {
      spotPos.x += (target.x - spotPos.x) * 0.18;
      spotPos.y += (target.y - spotPos.y) * 0.18;
      ringPos.x += (target.x - ringPos.x) * 0.10;
      ringPos.y += (target.y - ringPos.y) * 0.10;
      spot.style.transform = `translate3d(${spotPos.x - SPOT_HALF}px, ${spotPos.y - SPOT_HALF}px, 0)`;
      ring.style.transform = `translate3d(${ringPos.x - RING_HALF}px, ${ringPos.y - RING_HALF}px, 0)`;
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden print:hidden" aria-hidden="true">
      <div
        ref={spotRef}
        className="cursor-spotlight absolute left-0 top-0 h-[420px] w-[420px] rounded-full opacity-0 transition-opacity duration-500"
      />
      <div
        ref={ringRef}
        className="cursor-ring absolute left-0 top-0 h-28 w-28 rounded-full opacity-0 transition-opacity duration-500"
      />
    </div>
  );
}
