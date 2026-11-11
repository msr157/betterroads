export const DLP_NOTICE_DISCLAIMER =
  'This is an automatically assembled draft for civic follow-up. It is not legal advice, not a filed complaint, and does not create any obligation on BetterRoads. Verify tender clauses, officer details, and sensor evidence before sending. Do not auto-email officials from this tool.';

export type DlpNoticeInput = {
  tenderReference: string | null;
  agency: string | null;
  divisionUnit: string | null;
  roadName: string;
  city: string;
  workTitle: string | null;
  contractorName: string;
  sanctionedEstimate: number | null;
  awardedBid: number | null;
  startDate: string | null;
  endDate: string | null;
  dlpMonths: number | null;
  dlpEndDate: string | null;
  guaranteeUntil: string | null;
  segmentKey?: string | null;
  currentRqi?: number | null;
  potholeCount?: number | null;
  officerName?: string | null;
  officerRole?: string | null;
};

function inr(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return 'not stated in BetterRoads copy';
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function buildDlpNoticeDraft(input: DlpNoticeInput): string {
  const warranty = input.dlpEndDate ?? input.guaranteeUntil ?? 'not determined';
  const lines = [
    'DRAFT — Defect Liability / Warranty Follow-up Notice',
    '',
    DLP_NOTICE_DISCLAIMER,
    '',
    `To: ${input.officerName ? `${input.officerRole ?? 'Officer'} ${input.officerName}` : 'The Executive Engineer / Competent Authority'}`,
    `Agency: ${input.agency ?? 'as on tender portal'}`,
    input.divisionUnit ? `Division / unit: ${input.divisionUnit}` : null,
    `City: ${input.city}`,
    '',
    'Subject: Request to enforce defect liability obligations on a public road under active warranty',
    '',
    'Madam / Sir,',
    '',
    `This draft concerns road work recorded against tender ${input.tenderReference ?? '(reference unavailable)'} on “${input.roadName}” (${input.city}).`,
    input.workTitle ? `Work title (from tender copy): ${input.workTitle}` : null,
    `Contractor on record: ${input.contractorName}`,
    `Sanctioned estimate: ${inr(input.sanctionedEstimate)}; awarded / L1 value: ${inr(input.awardedBid)}`,
    `Work dates on record: start ${input.startDate ?? '—'}, completion ${input.endDate ?? '—'}`,
    `Defect liability months on record: ${input.dlpMonths ?? '—'}; warranty end on record: ${warranty}`,
    '',
    'BetterRoads citizen telemetry (accepted journeys only) currently indicates:',
    input.currentRqi != null ? `- Road Quality Index near this section: ${Math.round(input.currentRqi)} / 100` : '- RQI: not enough accepted samples on the linked cell',
    input.potholeCount != null ? `- Automatic pothole hotspot count linked nearby: ${input.potholeCount}` : null,
    input.segmentKey ? `- Internal segment key (not an official chainage): ${input.segmentKey}` : null,
    '',
    'Request: Please examine whether the contractor’s defect liability / warranty clause (for example PWD Clause 17 / CPWD Form 7–8 style DLP language, or the equivalent municipal GCC clause) requires rectification at the contractor’s cost, and take lawful action if applicable.',
    '',
    'Attachments the sender should add manually: tender PDF, photographs, and any RTI / grievance IDs.',
    '',
    'Yours faithfully,',
    '[Citizen / researcher name]',
    '',
    '— End of BetterRoads draft —',
  ];
  return lines.filter((l) => l != null).join('\n');
}
