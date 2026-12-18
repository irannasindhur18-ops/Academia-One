export interface AttendanceCalculationResult {
  conducted: number;
  attended: number;
  percentage: number | null;
  meetsThreshold: boolean | null;
  classesNeededForThreshold: number | null;
  achievable: boolean;
}

/**
 * Computes exact attendance percentage and shortage recovery count from actual persisted records.
 * Formula: Attendance Percentage = (Classes Attended / Total Classes Conducted) * 100
 * Recovery formula to reach threshold T (%):
 *   (A + x) / (C + x) >= T / 100
 *   100A + 100x >= TC + Tx
 *   x(100 - T) >= TC - 100A
 *   x = ceil((T * C - 100 * A) / (100 - T))
 */
export function calculateAttendanceMetrics(
  attended: number,
  conducted: number,
  threshold: number = 75,
): AttendanceCalculationResult {
  const safeConducted = Math.max(0, Math.floor(conducted));
  const safeAttended = Math.max(0, Math.min(safeConducted, Math.floor(attended)));
  const safeThreshold = Math.min(100, Math.max(1, threshold));

  if (safeConducted === 0) {
    return {
      conducted: 0,
      attended: 0,
      percentage: null,
      meetsThreshold: null,
      classesNeededForThreshold: null,
      achievable: true,
    };
  }

  const rawPercentage = (safeAttended / safeConducted) * 100;
  const percentage = Math.round(rawPercentage * 100) / 100;
  const meetsThreshold = rawPercentage + 1e-9 >= safeThreshold;

  if (meetsThreshold) {
    return {
      conducted: safeConducted,
      attended: safeAttended,
      percentage,
      meetsThreshold: true,
      classesNeededForThreshold: 0,
      achievable: true,
    };
  }

  if (safeThreshold >= 100) {
    return {
      conducted: safeConducted,
      attended: safeAttended,
      percentage,
      meetsThreshold: false,
      classesNeededForThreshold: null,
      achievable: false,
    };
  }

  const numerator = safeThreshold * safeConducted - 100 * safeAttended;
  const denominator = 100 - safeThreshold;
  const needed = Math.max(1, Math.ceil(numerator / denominator));

  return {
    conducted: safeConducted,
    attended: safeAttended,
    percentage,
    meetsThreshold: false,
    classesNeededForThreshold: needed,
    achievable: true,
  };
}

export function computeLetterGrade(obtained: number, maxMarks: number): string {
  if (maxMarks <= 0) return '—';
  const pct = (obtained / maxMarks) * 100;
  if (pct >= 90) return 'O';
  if (pct >= 80) return 'A+';
  if (pct >= 70) return 'A';
  if (pct >= 60) return 'B+';
  if (pct >= 55) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'P';
  return 'F';
}
