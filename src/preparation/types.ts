export type ActiveAudioPreparation = {
  documentId: string;
  title: string;
  message: string;
  paragraph: number;
  totalParagraphs: number;
  generated: number;
  percent: number;
  startedAt: number;
};

export type AudioTimeEstimate = {
  elapsedMs: number;
  remainingMs: number | null;
};

export function audioTimeEstimate(
  job: ActiveAudioPreparation,
  now: number,
): AudioTimeEstimate {
  const elapsedMs = Math.max(0, now - job.startedAt);
  const remainingParagraphs = Math.max(0, job.totalParagraphs - job.paragraph);
  const perParagraph = job.generated > 0 ? elapsedMs / job.generated : null;

  return {
    elapsedMs,
    remainingMs:
      perParagraph === null ? null : perParagraph * remainingParagraphs,
  };
}
