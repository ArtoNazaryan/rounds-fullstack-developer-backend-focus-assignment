export enum RequestPriority {
  /** Scheduled polls. */
  Normal = 'normal',
  /** A user is waiting on the response (the check when adding a competitor). */
  High = 'high',
}
