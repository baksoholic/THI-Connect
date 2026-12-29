import React from "react";

interface ThiConnectLogoProps {
  className?: string;
}

export default function ThiConnectLogo({ className = "w-7 h-7" }: ThiConnectLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="thiLinkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2D74A8" />
          <stop offset="100%" stopColor="#58B6C0" />
        </linearGradient>
        <radialGradient id="thiHubGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#5298C9" />
          <stop offset="100%" stopColor="#256394" />
        </radialGradient>
        <radialGradient id="thiBlueNode" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#5DA4D6" />
          <stop offset="100%" stopColor="#2B6DA3" />
        </radialGradient>
        <radialGradient id="thiTealNode" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#9BE0DE" />
          <stop offset="100%" stopColor="#4FA9B0" />
        </radialGradient>
      </defs>
      <line
        x1="31"
        y1="31"
        x2="18"
        y2="18"
        stroke="url(#thiLinkGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <line
        x1="31"
        y1="31"
        x2="46"
        y2="16"
        stroke="url(#thiLinkGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <line
        x1="31"
        y1="31"
        x2="50"
        y2="35"
        stroke="url(#thiLinkGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <line
        x1="31"
        y1="31"
        x2="36"
        y2="50"
        stroke="url(#thiLinkGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <line
        x1="31"
        y1="31"
        x2="16"
        y2="46"
        stroke="url(#thiLinkGrad)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="5" fill="url(#thiTealNode)" />
      <circle cx="46" cy="16" r="6" fill="url(#thiBlueNode)" />
      <circle cx="50" cy="35" r="5" fill="url(#thiTealNode)" />
      <circle cx="36" cy="50" r="4.8" fill="url(#thiTealNode)" />
      <circle cx="16" cy="46" r="5.8" fill="url(#thiBlueNode)" />
      <circle cx="31" cy="31" r="8" fill="url(#thiHubGrad)" />
    </svg>
  );
}
