import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;

const base: P = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
};

export function IconClock(p: P) {
  return (
    <svg {...base} {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.4V12l3.1 2" />
    </svg>
  );
}

export function IconReceipt(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z" />
      <path d="M9 8h6M9 11.5h6M9 15h3.5" />
    </svg>
  );
}

export function IconCheck(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M4.5 12.8l4.6 4.7L19.5 6.8" />
    </svg>
  );
}

export function IconX(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function IconArrowRight(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M4.5 12h14.5M13 6l6 6-6 6" />
    </svg>
  );
}

export function IconPause(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M8.5 5.5v13M15.5 5.5v13" />
    </svg>
  );
}

export function IconPlay(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M7.5 5.5l11 6.5-11 6.5z" fill="currentColor" />
    </svg>
  );
}

export function IconSoundOn(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" />
      <path d="M15.5 9a4.2 4.2 0 010 6M18 6.5a7.7 7.7 0 010 11" />
    </svg>
  );
}

export function IconSoundOff(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  );
}

export function IconInfo(p: P) {
  return (
    <svg {...base} {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.2M12 7.6v.2" />
    </svg>
  );
}

export function IconCopy(p: P) {
  return (
    <svg {...base} {...p}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6.6a2 2 0 00-2-2H6.6a2 2 0 00-2 2v6.9a2 2 0 002 2h1.9" />
    </svg>
  );
}

export function IconPin(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M9 3.5h6l-.8 5.2 3 3.3H6.8l3-3.3z" />
      <path d="M12 12v8.5" />
    </svg>
  );
}

export function IconRefresh(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M19.5 12a7.5 7.5 0 11-2.2-5.3" />
      <path d="M19.5 4.5v4h-4" />
    </svg>
  );
}

export function IconSpark(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M12 3.5l1.9 5.2 5.2 1.9-5.2 1.9L12 17.7l-1.9-5.2-5.2-1.9 5.2-1.9z" />
      <path d="M19 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </svg>
  );
}

export function IconExternal(p: P) {
  return (
    <svg {...base} {...p}>
      <path d="M13.5 5H19v5.5M19 5l-8.5 8.5" />
      <path d="M11 6H6.5a1.5 1.5 0 00-1.5 1.5v10A1.5 1.5 0 006.5 19h10a1.5 1.5 0 001.5-1.5V13" />
    </svg>
  );
}
