import { useMemo } from 'react';

const GRID_SIZE = 21;

function finderCell(row: number, col: number, originRow: number, originCol: number): boolean | null {
  const localRow = row - originRow;
  const localCol = col - originCol;
  if (localRow < 0 || localRow > 6 || localCol < 0 || localCol > 6) return null;
  const onBorder = localRow === 0 || localRow === 6 || localCol === 0 || localCol === 6;
  const inCenter = localRow >= 2 && localRow <= 4 && localCol >= 2 && localCol <= 4;
  return onBorder || inCenter;
}

function buildMatrix(payload: string): boolean[][] {
  let seed = 2166136261;
  for (let index = 0; index < payload.length; index += 1) {
    seed ^= payload.charCodeAt(index);
    seed = Math.imul(seed, 16777619);
  }
  const nextBit = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
    seed ^= seed << 13;
    return (seed >>> 0) % 2 === 0;
  };

  const matrix: boolean[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => false),
  );

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const topLeft = finderCell(row, col, 0, 0);
      const topRight = finderCell(row, col, 0, GRID_SIZE - 7);
      const bottomLeft = finderCell(row, col, GRID_SIZE - 7, 0);
      if (topLeft !== null) matrix[row][col] = topLeft;
      else if (topRight !== null) matrix[row][col] = topRight;
      else if (bottomLeft !== null) matrix[row][col] = bottomLeft;
      else if (row === 6 || col === 6) matrix[row][col] = (row + col) % 2 === 0;
      else matrix[row][col] = nextBit();
    }
  }
  return matrix;
}

/** Decorative pairing QR pattern rendered inline (never a screenshot). */
export function PairingQr({ payload, muted = false }: { payload: string; muted?: boolean }) {
  const matrix = useMemo(() => buildMatrix(payload), [payload]);

  return (
    <svg
      viewBox={`-1 -1 ${GRID_SIZE + 2} ${GRID_SIZE + 2}`}
      role="img"
      aria-label="رمز QR توضيحي لربط واتساب"
      data-testid="pairing-qr"
      className={muted ? 'pairing-qr is-muted opacity-30' : 'pairing-qr'}
      shapeRendering="crispEdges"
    >
      <rect x={-1} y={-1} width={GRID_SIZE + 2} height={GRID_SIZE + 2} fill="#ffffff" />
      {matrix.map((row, rowIndex) =>
        row.map((filled, colIndex) =>
          filled ? (
            <rect
              key={`${rowIndex}-${colIndex}`}
              x={colIndex}
              y={rowIndex}
              width={1}
              height={1}
              fill="#0b0b0c"
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
