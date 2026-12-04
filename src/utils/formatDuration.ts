/**
 * Helper to ensure travel duration is always strictly in "jam:menit" format (e.g. "2:45", "9:13")
 */
export function formatDurationHHMM(duration: string | undefined): string {
  if (!duration) return '0:00';
  const trimmed = duration.trim();

  // If already "1:15" or "9:13"
  if (/^\d+:\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Parse if it was like "1 Jam 15 Menit" or "2 Jam 45 Menit (46.2 km)"
  const hoursMatch = trimmed.match(/(\d+)\s*(?:Jam|j|h)/i);
  const minsMatch = trimmed.match(/(\d+)\s*(?:Menit|m|min)/i);

  if (hoursMatch || minsMatch) {
    const h = hoursMatch ? hoursMatch[1] : '0';
    const m = minsMatch ? minsMatch[1].padStart(2, '0') : '00';
    return `${h}:${m}`;
  }

  return trimmed;
}

/**
 * Computes exact duration from Depo departure time (e.g. "06:30 WIB") to Action time (e.g. "15:43 WIB")
 * Returns formatted "jam:menit" e.g. "9:13"
 */
export function computeDurationFromDepo(departureTime: string, actionTime?: string, fallbackDuration?: string): string {
  if (!actionTime) return formatDurationHHMM(fallbackDuration);
  const depMatch = departureTime.match(/(\d{1,2})[:.](\d{2})/);
  const actMatch = actionTime.match(/(\d{1,2})[:.](\d{2})/);
  if (depMatch && actMatch) {
    const depM = parseInt(depMatch[1], 10) * 60 + parseInt(depMatch[2], 10);
    const actM = parseInt(actMatch[1], 10) * 60 + parseInt(actMatch[2], 10);
    let diff = actM - depM;
    if (diff < 0) diff += 24 * 60;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return `${h}:${m.toString().padStart(2, '0')}`;
  }
  return formatDurationHHMM(fallbackDuration);
}

function parseFlexibleDateParts(dateStr?: string): [number, number, number] | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])];
  }
  const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    return [Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1])];
  }
  return null;
}

/**
 * Computes Lead Time in "jam:menit" (HH:MM) using departure date+time and receive date+time
 */
export function computeLeadTimeFromCheckout(
  departureDate?: string,
  departureTime?: string,
  receiveDate?: string,
  receiveTime?: string,
  fallbackDuration?: string
): string {
  if (!departureTime || departureTime === '-' || !receiveTime || receiveTime === '-') {
    return fallbackDuration ? formatDurationHHMM(fallbackDuration) : '';
  }

  const depMatch = departureTime.match(/(\d{1,2})[:.](\d{2})/);
  const recMatch = receiveTime.match(/(\d{1,2})[:.](\d{2})/);
  if (!depMatch || !recMatch) {
    return fallbackDuration ? formatDurationHHMM(fallbackDuration) : '';
  }

  const dParts = parseFlexibleDateParts(departureDate);
  const rParts = parseFlexibleDateParts(receiveDate);

  if (dParts && rParts) {
    const depDt = new Date(
      dParts[0],
      dParts[1] - 1,
      dParts[2],
      parseInt(depMatch[1], 10),
      parseInt(depMatch[2], 10),
      0
    );
    const recDt = new Date(
      rParts[0],
      rParts[1] - 1,
      rParts[2],
      parseInt(recMatch[1], 10),
      parseInt(recMatch[2], 10),
      0
    );
    const diffMinutes = Math.round((recDt.getTime() - depDt.getTime()) / 60000);
    if (diffMinutes >= 0) {
      const h = Math.floor(diffMinutes / 60);
      const m = diffMinutes % 60;
      return `${h}:${m.toString().padStart(2, '0')}`;
    }
  }

  return computeDurationFromDepo(departureTime, receiveTime, fallbackDuration);
}
