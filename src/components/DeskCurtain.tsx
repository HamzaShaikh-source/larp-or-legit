import { useEffect, useState } from 'react';

const KEY = 'larp-or-legit:curtain:v1';

function shouldPlay(): boolean {
  try {
    if (window.sessionStorage.getItem(KEY)) return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  } catch {
    return false;
  }
  return true;
}

/** Two kraft-paper halves slide apart once per session, like opening the receipts desk. */
export function DeskCurtain() {
  const [show, setShow] = useState(shouldPlay);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!show) return;
    try {
      window.sessionStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    const t1 = window.setTimeout(() => setOpen(true), 620);
    const t2 = window.setTimeout(() => setShow(false), 1650);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [show]);

  if (!show) return null;

  return (
    <div className={`desk-curtain ${open ? 'open' : ''}`} aria-hidden="true">
      <div className="curtain-half left" />
      <div className="curtain-half right" />
      <div className="curtain-seal">
        <span>RECEIPTS DESK</span>
        <strong>OPEN</strong>
      </div>
    </div>
  );
}
