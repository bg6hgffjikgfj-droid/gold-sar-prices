import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({size = 38, className = ''}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#093326" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#C59B27"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      <defs>
        <linearGradient id="brandGoldGrad" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5E193" />
          <stop offset="52%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#9A721C" />
        </linearGradient>
      </defs>
      <path
        d="M35 12C23.4 12 14 21.4 14 33C14 44.6 23.4 54 35 54C28.2 51.6 23.2 45 23.2 33C23.2 21 28.2 14.4 35 12Z"
        stroke="url(#brandGoldGrad)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M26.5 21.5L34 18L43.5 37.5L36 41L26.5 21.5Z" fill="url(#brandGoldGrad)" />
      <circle
        cx="43.5"
        cy="27.5"
        r="8.5"
        fill="#093326"
        stroke="url(#brandGoldGrad)"
        strokeWidth="2.2"
      />
      <path
        d="M45.7 24.8C44.8 24.1 43.7 23.9 42.6 24.3C41.3 24.8 40.5 26 40.5 27.5C40.5 29 41.3 30.2 42.6 30.7C43.7 31.1 44.8 30.9 45.7 30.2M43.5 22.7V24.1M43.5 30.9V32.3"
        stroke="url(#brandGoldGrad)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
};
