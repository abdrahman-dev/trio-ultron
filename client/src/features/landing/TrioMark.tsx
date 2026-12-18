const PRIMARY_PATH =
  "M 7.0 122.0 Q 5.0 128.0 5.0 133.5 T 8.5 147.0 T 14.0 157.5 T 17.5 163.5 T 23.5 174.0 T 28.0 182.0 T 41.0 204.0 T 54.0 226.0 T 60.0 236.5 T 73.0 258.5 T 83.5 274.5 T 92.5 280.0 T 106.0 281.5 T 120.0 278.5 T 143.5 265.5 T 163.5 251.5 T 166.0 242.5 T 165.0 236.0 T 164.0 234.0 T 160.5 230.0 T 154.0 225.5 T 145.5 219.0 T 135.5 205.5 T 130.5 192.0 T 129.5 186.5 T 129.5 179.0 T 132.5 165.0 T 141.0 150.5 T 153.5 138.5 T 167.0 132.0 T 181.0 130.0 T 192.5 131.0 T 204.0 135.5 T 216.5 144.5 T 225.0 155.0 T 229.5 165.0 T 231.0 181.5 T 232.0 194.5 T 237.0 198.0 T 250.0 200.5 T 259.5 201.5 T 266.5 202.0 T 275.0 201.0 T 285.5 185.0 T 300.0 163.5 T 309.0 155.0 T 317.0 151.5 T 327.0 150.0 T 337.0 151.5 T 349.5 157.5 T 364.0 162.5 T 375.5 161.5 T 383.5 157.0 T 390.0 147.0 T 393.0 136.0 T 391.5 127.0 T 386.0 117.5 T 378.0 111.0 T 371.5 109.0 T 368.5 108.5 T 363.5 108.5 T 353.0 112.5 T 341.0 118.5 T 329.0 121.0 T 318.0 119.5 T 309.5 116.0 T 300.5 108.0 T 288.5 91.5 T 282.0 80.0 T 278.5 73.0 T 275.0 66.0 T 266.5 48.5 T 258.0 31.0 T 257.0 29.0 T 254.5 24.0 T 248.5 15.0 T 239.0 8.0 T 161.0 6.0 T 87.5 6.5 T 84.5 7.0 T 78.5 8.5 T 69.0 16.0 T 57.5 32.5 T 30.5 79.5 T 7.0 122.0 Z";

const CYAN_PATH =
  "M 492.5 10.5 Q 490.0 9.0 483.0 7.0 T 458.5 5.0 T 440.5 5.5 T 393.0 6.0 T 345.5 5.5 T 341.0 5.0 T 332.5 6.0 T 325.0 8.5 T 317.5 14.5 T 311.0 25.0 T 308.0 40.0 T 306.5 49.5 T 306.0 60.5 T 311.0 80.0 T 320.0 92.5 T 328.5 96.0 T 342.0 91.5 T 356.0 86.0 T 369.5 85.5 T 385.5 89.0 T 400.0 98.5 T 409.5 109.0 T 414.5 120.5 T 417.0 136.5 T 415.5 150.0 T 412.0 158.0 T 410.0 162.0 T 403.0 170.5 T 393.0 180.0 T 383.5 184.5 T 366.5 187.0 T 350.0 184.5 T 337.0 178.5 T 328.5 175.0 T 324.0 176.0 T 317.5 182.0 T 306.0 200.5 T 301.5 220.0 T 305.0 227.0 T 308.5 235.0 T 312.0 243.0 T 313.0 245.5 T 314.5 250.0 T 316.5 255.5 T 316.5 266.5 T 313.5 280.0 T 308.0 288.0 T 300.0 293.5 T 293.5 296.0 T 288.0 298.5 T 281.0 304.5 T 276.5 312.0 T 275.5 324.0 T 278.0 335.5 T 284.5 343.0 T 291.5 348.0 T 297.5 349.0 T 301.5 349.5 T 302.5 349.5 T 306.0 349.0 T 310.5 348.0 T 313.5 347.0 T 318.5 344.5 T 324.0 339.5 T 327.5 333.5 T 329.0 319.0 T 330.0 306.0 T 331.0 302.5 T 333.5 297.0 T 339.0 290.0 T 346.5 284.0 T 358.0 278.5 T 367.5 276.0 T 372.5 275.0 T 395.5 274.0 T 419.5 275.0 T 428.5 276.0 T 436.5 277.0 T 443.0 278.0 T 447.5 278.5 T 456.5 280.0 T 469.5 280.0 T 478.5 276.5 T 485.0 272.5 T 490.5 264.5 T 494.0 258.5 T 497.5 252.0 T 509.5 231.5 T 520.0 213.5 T 522.0 210.0 T 539.5 180.0 T 559.5 144.5 T 562.0 132.5 T 558.5 118.5 T 553.0 107.5 T 549.5 101.5 T 531.5 70.5 T 515.0 42.0 T 512.5 37.5 T 506.5 27.0 T 499.0 16.0 T 492.5 10.5 Z";

const MID_PATH =
  "M 170.5 157.0 Q 166.0 159.0 163.0 161.5 T 157.5 167.5 T 155.0 172.5 T 154.0 175.5 T 153.0 183.0 T 155.5 194.0 T 160.0 201.0 T 171.0 209.0 T 184.0 220.0 T 189.5 229.5 T 191.0 242.5 T 189.5 255.5 T 185.5 264.0 T 164.5 285.0 T 136.5 314.0 T 125.0 331.5 T 123.0 340.5 T 125.0 350.0 T 129.5 360.5 T 134.0 367.5 T 144.5 384.5 T 153.0 400.0 T 156.5 406.0 T 160.0 412.0 T 175.5 439.0 T 197.0 476.0 T 207.5 491.0 T 215.0 496.5 T 222.0 499.0 T 282.5 500.0 T 339.5 499.5 T 342.5 499.0 T 349.5 497.0 T 359.0 490.5 T 371.0 473.0 T 387.5 444.5 T 397.0 428.0 T 403.0 417.5 T 409.0 407.0 T 411.0 403.5 T 414.5 397.5 T 427.5 375.0 T 441.0 351.0 T 442.5 339.0 T 438.5 328.0 T 422.0 313.5 T 404.5 301.5 T 384.0 300.5 T 366.5 302.0 T 362.5 303.5 T 357.0 307.0 T 353.5 311.5 T 353.0 321.0 T 352.0 331.5 T 351.0 336.0 T 346.5 346.0 T 337.5 358.5 T 327.0 366.5 T 313.0 372.0 T 301.0 374.0 T 294.5 373.0 T 290.0 372.0 T 282.0 369.5 T 272.5 364.5 T 265.0 358.0 T 258.5 350.0 T 253.5 338.5 T 251.0 322.5 T 253.5 307.0 T 258.0 297.0 T 265.5 288.5 T 279.0 278.5 T 289.0 271.5 T 291.0 264.5 T 283.0 243.5 T 259.0 227.0 T 240.0 226.0 T 234.0 225.0 T 227.5 223.5 T 219.0 218.0 T 211.5 210.0 T 208.0 202.5 T 207.5 188.0 T 207.0 173.5 T 203.5 166.0 T 196.5 159.0 T 187.0 155.0 T 178.5 154.5 T 170.5 157.0 Z";

const PIECES = [
  { id: "primary", pathId: "trio-primary", side: "#003a9f", gradient: "primary-top", opacity: 0.2 },
  { id: "cyan", pathId: "trio-cyan", side: "#087b91", gradient: "cyan-top", opacity: 0.24 },
  { id: "mid", pathId: "trio-mid", side: "#193f94", gradient: "mid-top", opacity: 0.22 },
] as const;

export function TrioMarkDefinitions() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: "absolute", overflow: "hidden" }}
    >
      <defs>
        <path id="trio-primary" d={PRIMARY_PATH} />
        <path id="trio-cyan" d={CYAN_PATH} />
        <path id="trio-mid" d={MID_PATH} />
        <linearGradient id="primary-top" x1="0" y1="0" x2="85%" y2="100%">
          <stop offset="0" stopColor="#5a8dff" />
          <stop offset="0.38" stopColor="#1261f4" />
          <stop offset="1" stopColor="#0043c6" />
        </linearGradient>
        <linearGradient id="cyan-top" x1="10%" y1="0" x2="85%" y2="100%">
          <stop offset="0" stopColor="#63d8e8" />
          <stop offset="0.42" stopColor="#16b0cd" />
          <stop offset="1" stopColor="#07849e" />
        </linearGradient>
        <linearGradient id="mid-top" x1="0" y1="0" x2="90%" y2="100%">
          <stop offset="0" stopColor="#78a1f4" />
          <stop offset="0.42" stopColor="#326ee1" />
          <stop offset="1" stopColor="#1c4cae" />
        </linearGradient>
        <filter id="piece-lift" x="-20%" y="-20%" width="150%" height="160%">
          <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#0f172a" floodOpacity="0.16" />
        </filter>
      </defs>
    </svg>
  );
}

export function TrioMark({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 567 505" aria-hidden="true">
      <use href="#trio-primary" fill="#004eeb" />
      <use href="#trio-cyan" fill="#0ea5c4" />
      <use href="#trio-mid" fill="#2563d6" />
    </svg>
  );
}

interface TrioMark3DProps {
  variant: "hero" | "builder";
  connectedPieces?: readonly boolean[];
}

export function TrioMark3D({ variant, connectedPieces = [true, true, true] }: TrioMark3DProps) {
  const isHero = variant === "hero";
  const connectedCount = connectedPieces.filter(Boolean).length;

  return (
    <svg
      className={isHero ? "trio-3d" : "builder-mark"}
      viewBox={isHero ? "-35 -35 650 590" : "-95 -90 760 690"}
      role="img"
      aria-label={
        isHero
          ? "Trio's three connected pieces in 3D"
          : `Trio team formation with ${connectedCount} of 3 pieces connected`
      }
    >
      {PIECES.map((piece, index) => {
        const depths = isHero ? [24, 21, 18, 15, 12, 9, 6, 3] : [24, 20, 16, 12, 8, 4];
        const connected = connectedPieces[index] ?? false;
        const pieceClass = isHero
          ? `piece piece-${piece.id}`
          : `builder-piece builder-${piece.id}${connected ? " is-connected" : ""}`;

        return (
          <g className={pieceClass} data-piece={index} key={piece.id}>
            <g className={isHero ? "piece-inner" : undefined}>
              <g fill={piece.side}>
                {depths.map((depth) => (
                  <use href={`#${piece.pathId}`} transform={`translate(0 ${depth})`} key={depth} />
                ))}
              </g>
              <g filter="url(#piece-lift)">
                <use href={`#${piece.pathId}`} fill={`url(#${piece.gradient})`} />
                <use
                  href={`#${piece.pathId}`}
                  fill="none"
                  stroke="#ffffff"
                  strokeOpacity={piece.opacity}
                  strokeWidth="2"
                />
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
