import React, { useMemo, useRef } from 'react';
import { useAvatarMotion } from '../hooks/useAvatarMotion';
import './RobotAvatar.css';

function normalizeLabel(state) {
  if (typeof state === 'string') return state.toLowerCase();
  return (state?.primary || 'IDLE').toLowerCase();
}

export default function RobotAvatar({ state }) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const refs = useMemo(() => ({ wrapperRef, canvasRef }), []);
  const motion = useAvatarMotion(state, refs);
  const s = normalizeLabel(state);

  return (
    <div
      ref={wrapperRef}
      className={`cherry-avatar-wrap ${motion.className}`}
      role="img"
      aria-label={`Brainy robot - ${s}`}
    >
      <canvas
        ref={canvasRef}
        className="cherry-particles"
        width={180}
        height={180}
      />

      {s === 'sleep' && (
        <div className="fx-zzz">
          <span style={{ '--i': 0 }}>Z</span>
          <span style={{ '--i': 1 }}>z</span>
          <span style={{ '--i': 2 }}>z</span>
        </div>
      )}

      {(s === 'alert' || motion.layers.includes('NOTIFICATION')) && (
        <div className="fx-alert">!</div>
      )}

      {s === 'thinking' && (
        <div className="fx-thinking">
          <span />
          <span />
          <span />
        </div>
      )}

      {(s === 'polling' || motion.layers.includes('PROCESSING')) && (
        <>
          <div className="fx-scan-panel">
            <i />
            <i />
            <i />
          </div>
        </>
      )}

      {s === 'wake' && <div className="fx-boot" />}

      <svg
        className="cherry-svg"
        viewBox="0 0 66 90"
        xmlns="http://www.w3.org/2000/svg"
        overflow="visible"
      >
        <defs>
          <radialGradient id="headGrad" cx="34%" cy="23%" r="80%">
            <stop offset="0%" stopColor="#d9f1ff" />
            <stop offset="44%" stopColor="#7f9fbd" />
            <stop offset="72%" stopColor="#395066" />
            <stop offset="100%" stopColor="#172333" />
          </radialGradient>
          <radialGradient id="bodyGrad" cx="38%" cy="22%" r="78%">
            <stop offset="0%" stopColor="#c8ebff" />
            <stop offset="58%" stopColor="#7392ad" />
            <stop offset="100%" stopColor="#182536" />
          </radialGradient>
          <linearGradient id="visorGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#101a2a" />
            <stop offset="48%" stopColor="#040b14" />
            <stop offset="100%" stopColor="#010409" />
          </linearGradient>
          <linearGradient id="glossGrad" x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.24)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
          <radialGradient id="jointGrad" cx="45%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#192434" />
            <stop offset="100%" stopColor="#050912" />
          </radialGradient>
          <radialGradient id="handGrad" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#27364a" />
            <stop offset="100%" stopColor="#050912" />
          </radialGradient>
          <linearGradient id="earGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#a6c9e8" />
            <stop offset="100%" stopColor="#32485e" />
          </linearGradient>
          <linearGradient id="shellStroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e0f7ff" />
            <stop offset="50%" stopColor="#5bd8ff" />
            <stop offset="100%" stopColor="#1a2c44" />
          </linearGradient>
          <radialGradient id="earKnobL" cx="30%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#be123c" />
          </radialGradient>
          <radialGradient id="earKnobR" cx="30%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#be123c" />
          </radialGradient>
          <filter id="softShadow">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodOpacity="0.4" />
          </filter>
          <filter id="screenGlow">
            <feGaussianBlur stdDeviation="1.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="visorClip">
            <rect x="8" y="6" width="50" height="34" rx="10" />
          </clipPath>
        </defs>

        <ellipse
          className="robot-shadow-svg"
          cx="33"
          cy="90"
          rx="22"
          ry="4"
          fill="rgba(0,0,0,0.35)"
          filter="url(#softShadow)"
        />

        <g className="robot-body-svg" filter="url(#softShadow)">
          <path
            className="robot-torso"
            d="M 18 59 C 22 53 44 53 48 59 C 54 70 49 85 33 86 C 17 85 12 70 18 59 Z"
            fill="url(#bodyGrad)"
            stroke="url(#shellStroke)"
            strokeWidth="1.1"
          />
          <path d="M 22 60 C 26 57 40 57 44 60" fill="none" stroke="rgba(255,255,255,0.72)" strokeWidth="1.2" strokeLinecap="round" />
          <g filter="url(#screenGlow)">
            <rect
              className="body-screen"
              x="23"
              y="65"
              width="22"
              height="13"
              rx="6"
              fill="#07111f"
              stroke="currentColor"
              strokeWidth="0.5"
              strokeOpacity="0.45"
            />
            <polyline
              className="heartbeat-line"
              points="24,71 27,71 29,66 31,76 33,71 36,71 38,68 40,74 42,71"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <circle cx="18" cy="72" r="3.5" fill="url(#jointGrad)" />
          <circle cx="48" cy="72" r="3.5" fill="url(#jointGrad)" />
        </g>

        <g className="arm-left-svg">
          <circle cx="13" cy="62" r="5" fill="url(#jointGrad)" filter="url(#softShadow)" />
          <path d="M 11 64 C 4 67 0 71 -2 76" fill="none" stroke="url(#earGrad)" strokeWidth="8" strokeLinecap="round" filter="url(#softShadow)" />
          <circle cx="-4" cy="78" r="5.5" fill="url(#handGrad)" filter="url(#softShadow)" />
        </g>

        <g className="arm-right-svg">
          <circle cx="53" cy="62" r="5" fill="url(#jointGrad)" filter="url(#softShadow)" />
          <path d="M 55 64 C 62 67 66 71 68 76" fill="none" stroke="url(#earGrad)" strokeWidth="8" strokeLinecap="round" filter="url(#softShadow)" />
          <circle cx="70" cy="78" r="5.5" fill="url(#handGrad)" filter="url(#softShadow)" />
          <g className="prop-mag-svg">
            <circle cx="58" cy="56" r="6.5" fill="rgba(56,189,248,0.16)" stroke="#dbeafe" strokeWidth="1.8" />
            <circle cx="58" cy="56" r="3.8" fill="rgba(56,189,248,0.12)" />
            <line x1="63" y1="61" x2="68" y2="67" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </g>

        <g className="ear-left-svg">
          <circle cx="4" cy="30" r="9" fill="url(#jointGrad)" />
          <circle cx="5" cy="30" r="5.6" fill="url(#earGrad)" />
        </g>

        <g className="ear-right-svg">
          <circle cx="62" cy="30" r="9" fill="url(#jointGrad)" />
          <circle cx="61" cy="30" r="5.6" fill="url(#earGrad)" />
        </g>

        <g className="robot-head-svg">
          <rect x="4" y="6" width="58" height="48" rx="23" fill="url(#headGrad)" />
          <path d="M 15 10 C 25 5 45 6 53 14" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="2" strokeLinecap="round" />

          <rect className="face-visor" x="10" y="17" width="46" height="27" rx="13.5" fill="url(#visorGrad)" />
          <rect className="face-visor-rim" x="10" y="17" width="46" height="27" rx="13.5" fill="none" stroke="rgba(91,216,255,0.35)" strokeWidth="1" />
          <rect x="13" y="19" width="40" height="8" rx="8" fill="url(#glossGrad)" clipPath="url(#visorClip)" />

          <g className="eyes-transform">
            <g className="eye-left">
              <circle className="eye-aura" cx="23" cy="31" r="9.2" />
              <circle className="eye-core" cx="23" cy="31" r="6.7" />
              <circle className="eye-inner" cx="23" cy="31" r="3.7" />
              <circle className="eye-glint" cx="20.8" cy="28.2" r="1.45" />
            </g>
            <g className="eye-right">
              <circle className="eye-aura" cx="43" cy="31" r="9.2" />
              <circle className="eye-core" cx="43" cy="31" r="6.7" />
              <circle className="eye-inner" cx="43" cy="31" r="3.7" />
              <circle className="eye-glint" cx="40.8" cy="28.2" r="1.45" />
            </g>
          </g>

          <ellipse className="robot-blush blush-left" cx="16" cy="42" rx="5" ry="3" />
          <ellipse className="robot-blush blush-right" cx="50" cy="42" rx="5" ry="3" />

          <path
            className="robot-mouth mouth-smile"
            d="M 26 48 Q 33 53 40 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            className="robot-mouth mouth-neutral"
            d="M 29 48 Q 33 48 37 48"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            className="robot-mouth mouth-alert"
            d="M 26 52 Q 33 46 40 52"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}
