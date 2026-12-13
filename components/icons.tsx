import type { SVGProps, ReactNode } from "react";
type Props = SVGProps<SVGSVGElement> & { size?: number };
const icon = (children: ReactNode) =>
  function Icon({ size = 18, ...props }: Props) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        {children}
      </svg>
    );
  };
export const LayoutDashboard = icon(
  <>
    <rect x="3" y="3" width="7" height="8" rx="1" />
    <rect x="14" y="3" width="7" height="5" rx="1" />
    <rect x="3" y="15" width="7" height="6" rx="1" />
    <rect x="14" y="12" width="7" height="9" rx="1" />
  </>,
);
export const ClipboardList = icon(
  <>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <rect x="9" y="2" width="6" height="4" rx="1" />
    <path d="M9 11h6M9 15h6" />
  </>,
);
export const ScanLine = icon(
  <>
    <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M3 12h18" />
    <path d="M8 8h8m-8 8h8" opacity=".5" />
  </>,
);
export const SlidersHorizontal = icon(
  <>
    <path d="M3 6h6m4 0h8M3 12h12m4 0h2M3 18h2m4 0h12" />
    <circle cx="11" cy="6" r="2" />
    <circle cx="17" cy="12" r="2" />
    <circle cx="7" cy="18" r="2" />
  </>,
);
export const BookOpen = icon(
  <>
    <path d="M12 5v16M12 5C9 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 1Z" />
  </>,
);
export const BarChart3 = icon(
  <>
    <path d="M3 3v18h18M7 16v-5m5 5V6m5 10V9" />
  </>,
);
export const GraduationCap = icon(
  <>
    <path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v8" />
  </>,
);
export const Search = icon(
  <>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m16 16 5 5" />
  </>,
);
export const Check = icon(<path d="m5 12 4 4L19 6" />);
export const ChevronRight = icon(<path d="m9 5 7 7-7 7" />);
export const ChevronLeft = icon(<path d="m15 5-7 7 7 7" />);
export const ZoomIn = icon(
  <>
    <circle cx="10" cy="10" r="7" />
    <path d="m15 15 6 6M7 10h6m-3-3v6" />
  </>,
);
export const ZoomOut = icon(
  <>
    <circle cx="10" cy="10" r="7" />
    <path d="m15 15 6 6M7 10h6" />
  </>,
);
export const RotateCw = icon(
  <>
    <path d="M20 10a8 8 0 1 0-2 8M20 4v6h-6" />
  </>,
);
export const Contrast = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
  </>,
);
export const Upload = icon(
  <>
    <path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5" />
  </>,
);
export const FileText = icon(
  <>
    <path d="M14 2H5v20h14V7l-5-5Zm0 0v6h5M8 12h8m-8 4h6" />
  </>,
);
export const ShieldCheck = icon(
  <>
    <path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6l8-4Z" />
    <path d="m8 12 3 3 5-6" />
  </>,
);
export const ArrowUpRight = icon(<path d="M6 18 18 6M6 6h12v12" />);
export const History = icon(
  <>
    <path d="M4 10a8 8 0 1 1 2 8M4 4v6h6m2-3v5l3 2" />
  </>,
);
export const Menu = icon(<path d="M3 6h18M3 12h18M3 18h18" />);
export const Download = icon(
  <>
    <path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4" />
  </>,
);
export const Eye = icon(
  <>
    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);
export const EyeOff = icon(
  <>
    <path d="m3 3 18 18M10 5c6-1 12 7 12 7a20 20 0 0 1-4 4M6 6c-3 2-4 6-4 6s4 7 10 7c2 0 3-1 4-1M9 9a4 4 0 0 0 6 6" />
  </>,
);
export const Info = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6m0-10v.1" />
  </>,
);
export const X = icon(<path d="m6 6 12 12M6 18 18 6" />);
