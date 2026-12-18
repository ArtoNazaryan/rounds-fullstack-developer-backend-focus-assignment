export interface IPollerOptions {
  intervalSeconds: number;
  jitterRatio: number;
  retrySeconds: number;
  onChange?(): void;
}
