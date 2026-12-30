import React from 'react';
import { UiIconName } from '../types';

interface IconProps {
  name: UiIconName;
  size?: number;
  color?: string;
}

export const BrassIcon: React.FC<IconProps> = ({
  name,
  size = 26,
  color = '#C99A3B',
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: { display: 'block', flexShrink: 0 },
  };

  switch (name) {
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M12 8v8" />
          <path d="M8.5 11.5h7" />
        </svg>
      );
    case 'map':
      return (
        <svg {...common}>
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" y1="3" x2="9" y2="18" />
          <line x1="15" y1="6" x2="15" y2="21" />
        </svg>
      );
    case 'gear':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    case 'scroll':
      return (
        <svg {...common}>
          <path d="M8 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1" />
          <path d="M6 17h12" />
          <path d="M8 4a2 2 0 0 0-2 2v11" />
          <line x1="10" y1="9" x2="16" y2="9" />
          <line x1="10" y1="13" x2="16" y2="13" />
        </svg>
      );
    case 'scales':
      return (
        <svg {...common}>
          <line x1="12" y1="3" x2="12" y2="21" />
          <line x1="5" y1="7" x2="19" y2="7" />
          <path d="M5 7l-3 6h6l-3-6z" />
          <path d="M19 7l-3 6h6l-3-6z" />
          <line x1="8" y1="21" x2="16" y2="21" />
        </svg>
      );
    case 'crown':
      return (
        <svg {...common}>
          <path d="M3 18L5 7l5 4 2-6 2 6 5-4 2 11H3z" />
          <line x1="3" y1="21" x2="21" y2="21" />
        </svg>
      );
    case 'swords':
      return (
        <svg {...common}>
          <polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" />
          <line x1="13" y1="19" x2="19" y2="13" />
          <line x1="16" y1="16" x2="20" y2="20" />
          <polyline points="9.5 17.5 21 6 21 3 18 3 6.5 14.5" />
          <line x1="5" y1="13" x2="11" y2="19" />
          <line x1="4" y1="20" x2="8" y2="16" />
        </svg>
      );
    case 'ship':
      return (
        <svg {...common}>
          <path d="M3 17l2 3h14l2-3H3z" />
          <path d="M6 17v-5h12v5" />
          <path d="M10 12V7h4v5" />
          <path d="M12 4v3" />
        </svg>
      );
  }
};
