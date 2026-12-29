// Единое правило для автоматической отметки в списках, истории, прогнозе и премьерах.
export const MOVIE_COMPLETION = 0.9;
export const EPISODE_COMPLETION = 0.8;

export function isFinished(isTv: boolean, progress: number, duration: number): boolean {
  return duration > 0 && progress / duration >= (isTv ? EPISODE_COMPLETION : MOVIE_COMPLETION);
}
