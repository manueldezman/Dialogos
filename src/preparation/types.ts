export type PreparationStage = "audio" | "timestamps";

export type ActiveAudioPreparation = {
  documentId: string;
  title: string;
  message: string;
  stage: PreparationStage;
  audioReady: number;
  timestampsReady: number;
  totalParagraphs: number;
  generated: number;
  percent: number;
  startedAt: number;
};

export type TimedWord = {
  text: string;
  start: number;
  end: number;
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
  const remainingItems =
    job.totalParagraphs -
    job.audioReady +
    (job.totalParagraphs - job.timestampsReady);
  const perItem = job.generated > 0 ? elapsedMs / job.generated : null;

  return {
    elapsedMs,
    remainingMs: perItem === null ? null : perItem * remainingItems,
  };
}
