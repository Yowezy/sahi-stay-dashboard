import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

const QUIET_ZONE = 4;

/** Renders a real scannable QR code inline as SVG (never a screenshot). */
export function PairingQr({ payload, muted = false }: { payload: string; muted?: boolean }) {
  const { moduleCount, cells } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(payload || 'sahi-stay-pending-pairing');
    qr.make();
    const count = qr.getModuleCount();
    const darkCells: Array<[number, number]> = [];
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.isDark(row, col)) darkCells.push([row, col]);
      }
    }
    return { moduleCount: count, cells: darkCells };
  }, [payload]);

  const viewSize = moduleCount + QUIET_ZONE * 2;

  return (
    <svg
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      role="img"
      aria-label="رمز QR لربط واتساب"
      data-testid="pairing-qr"
      className={muted ? 'pairing-qr is-muted opacity-30' : 'pairing-qr'}
      shapeRendering="crispEdges"
    >
      <rect width={viewSize} height={viewSize} fill="#ffffff" />
      {cells.map(([row, col]) => (
        <rect
          key={`${row}-${col}`}
          x={col + QUIET_ZONE}
          y={row + QUIET_ZONE}
          width={1}
          height={1}
          fill="#0b0b0c"
        />
      ))}
    </svg>
  );
}
