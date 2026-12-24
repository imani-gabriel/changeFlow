import { useState } from 'react';
import changeflowLogoMark from '../assets/images/changeflow_logo_mark_1798129293598.jpg';

interface ChangeFlowLogoProps {
  /** Taille carrée en classes Tailwind (ex: "w-10 h-10", "w-24 h-24") */
  sizeClassName?: string;
  /** Style de conteneur selon le fond parent */
  variant?: 'plain' | 'surface';
  className?: string;
  alt?: string;
}

export function ChangeFlowLogo({
  sizeClassName = 'w-10 h-10',
  variant = 'surface',
  className = '',
  alt = 'Logo ChangeFlow',
}: ChangeFlowLogoProps) {
  const [imgError, setImgError] = useState(false);

  const containerClasses =
    variant === 'surface'
      ? 'bg-white shadow-sm ring-1 ring-black/5 rounded-2xl p-1'
      : 'bg-white rounded-3xl';

  return (
    <div
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 ${sizeClassName} ${containerClasses} ${className}`}
    >
      {!imgError ? (
        <img
          src={changeflowLogoMark}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain select-none"
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full p-1"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={alt}
        >
          <path
            d="M42 18C34.5 11.5 22.8 12.2 16.5 20C11.4 26.3 11.8 35.4 17.5 41.2"
            stroke="#1662D4"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path d="M36 10L45 18.5L34.5 24" fill="#1662D4" />
          <path
            d="M22 46C29.5 52.5 41.2 51.8 47.5 44C52.6 37.7 52.2 28.6 46.5 22.8"
            stroke="#1EA8E7"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path d="M28 54L19 45.5L29.5 40" fill="#1EA8E7" />
          <path d="M47 16L52 21L45 20Z" fill="#10B981" />
          <path d="M17 48L12 43L19 44Z" fill="#10B981" />
        </svg>
      )}
    </div>
  );
}
