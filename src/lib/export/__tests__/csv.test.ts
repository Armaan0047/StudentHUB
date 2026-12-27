import { describe, expect, it } from "vitest";
import {
  buildExportFilename,
  buildSubmissionsCsv,
  sanitizeCsvCell,
  type CsvExportTargetMeta,
} from "@/lib/export/csv";
import type { RosterStudentRow } from "@/lib/queries/teacher-helpers";

describe("CSV Export Helper & Formula-Injection Protection", () => {
  it("prefixes formula-injection leading characters (=, +, -, @, \\t, \\r) with a single quote", () => {
    expect(sanitizeCsvCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A5)")).toBe("'+SUM(A1:A5)");
    expect(sanitizeCsvCell("-10+20")).toBe("'-10+20");
    expect(sanitizeCsvCell("@HYPERLINK(\"http://evil.com\")")).toBe(
      "\"'@HYPERLINK(\"\"http://evil.com\"\")\"",
    );
    expect(sanitizeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(sanitizeCsvCell("\r=1+1")).toBe("\"'\r=1+1\"");
  });

  it("applies RFC 4180 quoting for commas, quotes, and newlines", () => {
    expect(sanitizeCsvCell("Good work, neat diagrams")).toBe(
      '"Good work, neat diagrams"',
    );
    expect(sanitizeCsvCell('Said "well done"')).toBe('"Said ""well done"""');
    expect(sanitizeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell(undefined)).toBe("");
    expect(sanitizeCsvCell(9.5)).toBe("9.5");
  });

  it("builds RFC 4180 CRLF CSV with sanitized verified marks and remarks", () => {
    const target: CsvExportTargetMeta = {
      targetType: "assignment",
      title: "Unit 2 — ER Modeling",
      experimentNumber: null,
      subjectCode: "4CS4-05",
      subjectName: "Database Management Systems",
      sectionCode: "A",
      sectionName: "Section A — CS",
      maxMarks: 10,
    };

    const roster: RosterStudentRow[] = [
      {
        studentId: "stu-1",
        fullName: "Synthetic Student A01",
        email: "student.synth.a01@poornima.org",
        rollNumber: "PIET24CS001",
        sectionId: "sec-a",
        progressStatus: null,
        submission: {
          id: "sub-1",
          status: "verified",
          marks: 9.5,
          facultyRemarks: "=IMPORTXML(\"http://bad.test\")",
          verifiedBy: "teacher-1",
          verifiedAt: "2026-03-15T10:30:00Z",
          updatedAt: "2026-03-15T10:30:00Z",
        },
      },
      {
        studentId: "stu-2",
        fullName: "+Formula Name",
        email: "student.synth.a02@poornima.org",
        rollNumber: null,
        sectionId: "sec-a",
        progressStatus: null,
        submission: {
          id: null,
          status: "pending",
          marks: null,
          facultyRemarks: null,
          verifiedBy: null,
          verifiedAt: null,
          updatedAt: null,
        },
      },
    ];

    const csv = buildSubmissionsCsv(target, roster);
    const lines = csv.split("\r\n");

    expect(lines[0]).toBe(
      "Roll Number,Student Name,Email,Section,Subject Code,Subject Name,Coursework Type,Coursework Title,Verification Status,Marks,Max Marks,Faculty Remarks,Verified At",
    );
    expect(lines[1]).toContain("PIET24CS001,Synthetic Student A01");
    expect(lines[1]).toContain('"\'=IMPORTXML(""http://bad.test"")"');
    expect(lines[1]).toContain("verified,9.5,10");
    expect(lines[2]).toContain(",'+Formula Name,student.synth.a02@poornima.org");
    expect(lines[2]).toContain("pending,,10,,");
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("generates safe ASCII filenames for assignments and lab experiments", () => {
    expect(
      buildExportFilename({
        targetType: "lab_experiment",
        title: "SQL Joins & Views!",
        experimentNumber: 3,
        subjectCode: "4CS4-21",
        subjectName: "DBMS Lab",
        sectionCode: "D",
        sectionName: "Section D — CS(R)",
        maxMarks: 10,
      }),
    ).toBe("studenthub-4cs4-21-sec-d-lab-exp-3-sql-joins-views.csv");
  });
});
