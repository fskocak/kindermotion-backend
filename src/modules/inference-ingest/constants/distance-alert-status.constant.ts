export const DISTANCE_ALERT_STATUSES = {
  active: 'ACTIVE',
  acknowledged: 'ACKNOWLEDGED',
  dismissed: 'DISMISSED',
} as const;

export type DistanceAlertStatus =
  (typeof DISTANCE_ALERT_STATUSES)[keyof typeof DISTANCE_ALERT_STATUSES];
