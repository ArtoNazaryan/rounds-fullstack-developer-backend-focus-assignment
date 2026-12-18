export interface IPeriodicJobOptions {
  name: string;
  intervalMs: number;
  run(): Promise<unknown>;
}
