'use client';

import { useId } from 'react';

export type MatePose = 'idle' | 'cover' | 'peek' | 'happy';

/** hex өнгийг цагаан (to=255) эсвэл хар (to=0) руу t хувиар холино */
function mix(hex: string, t: number, to: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * t).toString(16).padStart(2, '0')).join('');
}

/**
 * Мэйт — StudyMate-ийн дүрс (зөөлөн тоглоом хэлбэртэй SVG).
 * pose: idle (энгийн), cover (нүдээ далдлах), peek (шагайх), happy (баярлах)
 * lookX/lookY: нүдний харах чиглэл (-9…9), hat: шинэ жилийн малгай
 */
export default function Mate({
  pose = 'idle',
  lookX = 0,
  lookY = 0,
  color = '#4f8df7',
  size = 300,
  hat = false,
  className,
}: {
  pose?: MatePose;
  lookX?: number;
  lookY?: number;
  color?: string;
  size?: number;
  hat?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${uid}${k}`;
  const url = (k: string) => `url(#${id(k)})`;
  const c = { hi: mix(color, 0.55, 255), mid: mix(color, 0.12, 0), deep: mix(color, 0.38, 0) };
  const lx = Math.max(-9, Math.min(9, lookX));
  const ly = Math.max(-9, Math.min(9, lookY));

  const arm = (side: 'l' | 'r'): React.CSSProperties => {
    const s = side === 'l' ? 1 : -1;
    let transform = 'none';
    if (pose === 'cover') transform = `translate(${78 * s}px,-58px) rotate(${-28 * s}deg)`;
    if (pose === 'peek') transform = side === 'l' ? 'translate(70px,-28px) rotate(-40deg)' : 'translate(-78px,-58px) rotate(28deg)';
    if (pose === 'happy') transform = `translate(${6 * s}px,-70px) rotate(${30 * s}deg)`;
    return { transition: 'transform .45s cubic-bezier(.3,1.5,.5,1)', transformBox: 'fill-box', transformOrigin: '50% 50%', transform };
  };
  const mouth = pose === 'happy' ? 'M136 200 Q150 222 164 200 Z' : pose === 'idle' ? 'M138 200 Q144 208 150 202 Q156 208 162 200' : 'M142 206 Q150 201 158 206';

  return (
    <svg width={size} height={Math.round(size * 1.1)} viewBox="0 0 300 330" role="img" aria-label="Мэйт — StudyMate-ийн дүрс" className={className}>
      <defs>
        <radialGradient id={id('b')} cx="36%" cy="26%" r="80%">
          <stop offset="0" stopColor={c.hi} />
          <stop offset=".45" stopColor={color} />
          <stop offset="1" stopColor={c.deep} />
        </radialGradient>
        <radialGradient id={id('l')} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor={c.hi} />
          <stop offset="1" stopColor={c.mid} />
        </radialGradient>
        <radialGradient id={id('f')} cx="30%" cy="30%" r="90%">
          <stop offset="0" stopColor="#b9f5d8" />
          <stop offset="1" stopColor="#22b07d" />
        </radialGradient>
        <filter id={id('s')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={id('r')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      <ellipse cx="150" cy="314" rx="84" ry="11" fill="#000" opacity=".35" filter={url('s')} />
      <ellipse cx="116" cy="298" rx="28" ry="17" fill={url('l')} />
      <ellipse cx="184" cy="298" rx="28" ry="17" fill={url('l')} />

      {!hat && (
        <g>
          <path d="M150 48 C150 34 154 24 162 16" stroke="#22b07d" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M160 20 C170 2 196 -2 206 8 C196 24 176 30 160 20Z" fill={url('f')} />
          <path d="M158 24 C146 10 124 10 118 20 C128 32 146 34 158 24Z" fill={url('f')} />
          <animateTransform attributeName="transform" type="rotate" values="0 150 48; 7 150 48; 0 150 48; -5 150 48; 0 150 48" dur="3.4s" repeatCount="indefinite" />
        </g>
      )}

      <path d="M150 44 C224 44 264 104 264 182 C264 256 214 304 150 304 C86 304 36 256 36 182 C36 104 76 44 150 44Z" fill={url('b')} />
      <path d="M232 92 C256 124 262 168 254 206" stroke="#fff" strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" fill="none" filter={url('r')} />
      <ellipse cx="104" cy="96" rx="40" ry="22" fill="#fff" opacity=".55" transform="rotate(-28 104 96)" filter={url('r')} />
      <ellipse cx="92" cy="86" rx="10" ry="6" fill="#fff" opacity=".9" transform="rotate(-28 92 86)" />

      {hat && (
        <g>
          <path d="M78 92 C80 40 112 14 150 14 C190 14 222 40 222 92 Z" fill="#e5484d" />
          <path d="M96 40 C100 54 100 70 98 88 M124 22 C126 44 126 66 124 88 M152 16 C152 40 152 64 152 88 M180 22 C178 44 178 66 180 88 M206 40 C202 54 202 70 204 88" stroke="#c23238" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".6" />
          <rect x="66" y="80" width="168" height="30" rx="15" fill="#f6efe4" />
          <circle cx="150" cy="10" r="16" fill="#f6efe4" />
        </g>
      )}

      <g style={{ transition: 'transform .12s', transform: `translate(${lx}px,${ly}px)` }}>
        {[122, 178].map((cx) => (
          <ellipse key={cx} cx={cx} cy="158" rx="17" ry="22" fill="#141824">
            <animate attributeName="ry" values="22;22;2;22" keyTimes="0;.92;.96;1" dur="4.8s" repeatCount="indefinite" />
          </ellipse>
        ))}
        <circle cx="128" cy="148" r="6.5" fill="#fff" />
        <circle cx="184" cy="148" r="6.5" fill="#fff" />
        <circle cx="117" cy="168" r="2.6" fill="#fff" opacity=".8" />
        <circle cx="173" cy="168" r="2.6" fill="#fff" opacity=".8" />
      </g>
      <ellipse cx="96" cy="192" rx="17" ry="10" fill="#ff8fb8" opacity=".65" filter={url('r')} />
      <ellipse cx="204" cy="192" rx="17" ry="10" fill="#ff8fb8" opacity=".65" filter={url('r')} />
      <path d={mouth} stroke="#141824" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill={pose === 'happy' ? '#e2557f' : 'none'} />

      <g style={arm('l')}>
        <ellipse cx="44" cy="212" rx="21" ry="30" fill={url('l')} transform="rotate(18 44 212)" />
      </g>
      <g style={arm('r')}>
        <ellipse cx="256" cy="212" rx="21" ry="30" fill={url('l')} transform="rotate(-18 256 212)" />
      </g>
    </svg>
  );
}
