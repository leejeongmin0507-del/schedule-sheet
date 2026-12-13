export default function Logo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="30 25 440 440"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <g fill="currentColor">
        <g opacity="0.5">
          <path d="M58,118 Q58,88 88,88 H411 Q441,88 441,118 V201 H58 Z" />
          <path d="M136,88.5 V66.5 A27.5,27.5 0 0 1 191,66.5 V88.5 Z M305,88.5 V66.5 A27.5,27.5 0 0 1 360,66.5 V88.5 Z" />
        </g>
        <rect x="136" y="88" width="55" height="2.5" />
        <rect x="305" y="88" width="55" height="2.5" />
        <path d="M58,233 H441 V420 Q441,450 411,450 H88 Q58,450 58,420 Z" />
      </g>
    </svg>
  );
}
