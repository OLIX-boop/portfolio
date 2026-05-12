import { useEffect, useRef, useState } from 'react';

// Cursore custom: un dot che segue il mouse 1:1 + un ring che lo insegue
// con lerp. Mute su touch device. Le coordinate sono aggiornate via
// requestAnimationFrame su refs (no re-render per frame).
export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [hovering, setHovering] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // disabilita su touch device
    if (window.matchMedia('(pointer: coarse)').matches) return;

    document.body.classList.add('cursor-none');

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) setVisible(true);

      // i cubi 3D settano document.body.style.cursor = 'pointer' al hover
      const bodyCursor = document.body.style.cursor;
      const target = e.target as HTMLElement | null;
      const targetCursor = target ? getComputedStyle(target).cursor : 'auto';
      const isPointer = bodyCursor === 'pointer' || targetCursor === 'pointer';
      setHovering((prev) => (prev !== isPointer ? isPointer : prev));
    };

    const onLeave = () => setVisible(false);
    const onEnter = () => setVisible(true);

    const loop = () => {
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
      }
      ringX += (mouseX - ringX) * 0.18;
      ringY += (mouseY - ringY) * 0.18;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      }
      raf = requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    raf = requestAnimationFrame(loop);

    return () => {
      document.body.classList.remove('cursor-none');
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
      cancelAnimationFrame(raf);
    };
  }, [visible]);

  return (
    <>
      <div
        ref={dotRef}
        className={`cursor-dot ${hovering ? 'hover' : ''} ${visible ? 'visible' : ''}`}
      />
      <div
        ref={ringRef}
        className={`cursor-ring ${hovering ? 'hover' : ''} ${visible ? 'visible' : ''}`}
      />
    </>
  );
}
