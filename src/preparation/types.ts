export type PreparationStage = "audio" | "timestamps";

export type ActiveAudioPreparation = {
  documentId: string;
  title: string;
  message: string;
  stage: PreparationStage;
  audioReady: number;
  timestampsReady: number;
  totalParagraphs: number;
  withTimestamps: boolean;
  audioWorkMs: number;
  audioWorkCount: number;
  timestampWorkMs: number;
  timestampWorkCount: number;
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
  const remainingAudio = Math.max(0, job.totalParagraphs - job.audioReady);
  const remainingTimestamps = job.withTimestamps
    ? Math.max(0, job.totalParagraphs - job.timestampsReady)
    : 0;
  const perAudio =
    job.audioWorkCount > 0 ? job.audioWorkMs / job.audioWorkCount : null;
  const perTimestamp =
    job.timestampWorkCount > 0
      ? job.timestampWorkMs / job.timestampWorkCount
      : null;
  let remainingMs: number | null = 0;

  if (remainingAudio > 0) {
    remainingMs = perAudio === null ? null : remainingAudio * perAudio;
  }

  if (remainingMs !== null && remainingTimestamps > 0) {
    remainingMs =
      perTimestamp === null
        ? null
        : remainingMs + remainingTimestamps * perTimestamp;
  }

  return { elapsedMs, remainingMs };
}
