export const FILE_ASSET_TYPES = {
  recording: 'RECORDING',
  snapshot: 'SNAPSHOT',
} as const;

export const FILE_ASSET_STATUSES = {
  ready: 'READY',
} as const;

export type FileAssetType =
  (typeof FILE_ASSET_TYPES)[keyof typeof FILE_ASSET_TYPES];

export type FileAssetStatus =
  (typeof FILE_ASSET_STATUSES)[keyof typeof FILE_ASSET_STATUSES];
