import type {
  CourseworkTargetType,
  RosterStudentRow,
} from "@/lib/queries/teacher-helpers";

/**
 * Matches leading characters that spreadsheet applications (Excel, Google Sheets,
 * LibreOffice Calc) interpret as formulas or DDE commands.
 */
const FORMULA_INJECTION_LEADING_PATTERN = /^[=+\-@\t\r]/;

export interface CsvExportTargetMeta {
  targetType: CourseworkTargetType;
  title: string;
  experimentNumber: number | null;
  subjectCode: string;
  subjectName: string;
  sectionCode: string;
  sectionName: string;
  maxMarks: number | null;
}

/**
 * Protects against CSV formula injection by prefixing values starting with
 * `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`), and applies
 * RFC 4180 quoting when needed.
 */
export function sanitizeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined) {
    return "";
  }

  let str = String(value);

  if (FORMULA_INJECTION_LEADING_PATTERN.test(str)) {
    str = `'${str}`;
  }

  const mustQuote =
    str.includes(",") ||
    str.includes('"') ||
    str.includes("\n") ||
    str.includes("\r");

  if (!mustQuote) {
    return str;
  }

  return `"${str.replaceAll('"', '""')}"`;
}

export function formatCsvRow(
  cells: ReadonlyArray<string | number | boolean | null | undefined>,
): string {
  return cells.map((cell) => sanitizeCsvCell(cell)).join(",");
}

export const SUBMISSIONS_CSV_HEADERS = [
  "Roll Number",
  "Student Name",
  "Email",
  "Section",
  "Subject Code",
  "Subject Name",
  "Coursework Type",
  "Coursework Title",
  "Verification Status",
  "Marks",
  "Max Marks",
  "Faculty Remarks",
  "Verified At",
] as const;

export function buildSubmissionsCsv(
  target: CsvExportTargetMeta,
  roster: ReadonlyArray<RosterStudentRow>,
): string {
  const courseworkTypeLabel =
    target.targetType === "assignment" ? "Assignment" : "Lab Experiment";
  const courseworkTitle =
    target.experimentNumber !== null
      ? `Exp ${target.experimentNumber}: ${target.title}`
      : target.title;

  const lines: string[] = [formatCsvRow(SUBMISSIONS_CSV_HEADERS)];

  for (const student of roster) {
    lines.push(
      formatCsvRow([
        student.rollNumber ?? "",
        student.fullName,
        student.email,
        target.sectionName,
        target.subjectCode,
        target.subjectName,
        courseworkTypeLabel,
        courseworkTitle,
        student.submission.status,
        student.submission.marks !== null ? student.submission.marks : "",
        target.maxMarks !== null ? target.maxMarks : "",
        student.submission.facultyRemarks ?? "",
        student.submission.verifiedAt ?? "",
      ]),
    );
  }

  return `${lines.join("\r\n")}\r\n`;
}

function slugSegment(input: string, maxLength: number): string {
  const cleaned = input
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, maxLength);
  return cleaned || "item";
}

/**
 * Generates an HTTP-safe ASCII attachment filename for the verified marks CSV.
 */
export function buildExportFilename(target: CsvExportTargetMeta): string {
  const subjectPart = slugSegment(target.subjectCode, 20);
  const sectionPart = slugSegment(target.sectionCode, 16);
  const kindPart = target.targetType === "assignment" ? "assignment" : "lab";
  const titlePart = slugSegment(
    target.experimentNumber !== null
      ? `exp-${target.experimentNumber}-${target.title}`
      : target.title,
    36,
  );
  return `studenthub-${subjectPart}-sec-${sectionPart}-${kindPart}-${titlePart}.csv`;
}
