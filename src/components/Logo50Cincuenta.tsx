import React from 'react';

export function Logo50Cincuenta({ className = '' }: { className?: string }) {
  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`}>
      <svg
        width="135"
        height="72"
        viewBox="0 0 180 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="50Cincuenta Negocios Inmobiliarios"
      >
        {/* Número 5 */}
        <path
          d="M52 14H82V23H61L59.5 31.5C61.5 30.2 64.5 29.4 68 29.4C77.5 29.4 84 35.5 84 44.5C84 54.2 76.2 60.5 65.5 60.5C57.2 60.5 51 56.2 49.2 49.5L58.5 47C59.6 50.4 62.2 52.3 65.8 52.3C70.6 52.3 74 49 74 44.4C74 39.8 70.6 36.8 65.5 36.8C62.2 36.8 59.5 38.2 58 40.3L50 38.5L52 14Z"
          fill="#2563EB"
        />
        {/* Número 0 estilizado con líneas verticales tipo edificio */}
        <ellipse
          cx="109"
          cy="37"
          rx="18"
          ry="22"
          stroke="#1E3A5F"
          strokeWidth="7.5"
        />
        <line x1="101" y1="22" x2="101" y2="52" stroke="#64748B" strokeWidth="2" />
        <line x1="106" y1="18" x2="106" y2="55" stroke="#64748B" strokeWidth="2" />
        <line x1="111" y1="18" x2="111" y2="55" stroke="#64748B" strokeWidth="2" />
        <line x1="116" y1="22" x2="116" y2="52" stroke="#64748B" strokeWidth="2" />

        {/* Texto CINCUENTA */}
        <text
          x="109"
          y="67"
          textAnchor="middle"
          fill="#475569"
          fontSize="9.5"
          fontWeight="700"
          fontFamily="Arial, Helvetica, sans-serif"
          letterSpacing="1.2"
        >
          CINCUENTA
        </text>

        {/* Texto NEGOCIOS */}
        <text
          x="90"
          y="80"
          textAnchor="middle"
          fill="#0F172A"
          fontSize="13.5"
          fontWeight="800"
          fontFamily="Arial, Helvetica, sans-serif"
          letterSpacing="3.2"
        >
          NEGOCIOS
        </text>

        {/* Línea separadora */}
        <line x1="16" y1="84" x2="164" y2="84" stroke="#94A3B8" strokeWidth="1" />

        {/* Texto INMOBILIARIOS */}
        <text
          x="90"
          y="94"
          textAnchor="middle"
          fill="#475569"
          fontSize="8.5"
          fontWeight="600"
          fontFamily="Arial, Helvetica, sans-serif"
          letterSpacing="2.8"
        >
          INMOBILIARIOS
        </text>
      </svg>
    </div>
  );
}
