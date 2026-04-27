import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { TeacherAssetAccessService } from './teacher-asset-access.service';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(),
}));

describe('TeacherAssetAccessService', () => {
  let service: TeacherAssetAccessService;
  let configService: {
    get: jest.Mock;
  };

  beforeEach(() => {
    configService = {
      get: jest.fn((key: string, defaultValue?: number) => {
        switch (key) {
          case 'LOCAL_ASSET_BASE_URL':
            return 'http://localhost:8001/media';
          case 'AWS_REGION':
            return 'eu-central-1';
          case 'AWS_ACCESS_KEY_ID':
            return 'test-access-key';
          case 'AWS_SECRET_ACCESS_KEY':
            return 'test-secret-key';
          case 'AWS_SESSION_TOKEN':
            return undefined;
          case 'AWS_S3_PRESIGN_TTL_SECONDS':
            return defaultValue ?? 300;
          default:
            return undefined;
        }
      }),
    };

    service = new TeacherAssetAccessService(configService as never);
    jest.mocked(getSignedUrl).mockReset();
  });

  it('creates preview and download signed URLs through the S3 access seam', async () => {
    jest
      .mocked(getSignedUrl)
      .mockResolvedValueOnce('https://signed.example.com/preview')
      .mockResolvedValueOnce('https://signed.example.com/download');

    await expect(
      service.createAccess({
        id: 'asset-1',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'recordings/class-1/video.mp4',
        content_type: 'video/mp4',
        status: 'READY',
      }),
    ).resolves.toMatchObject({
      previewUrl: 'https://signed.example.com/preview',
      downloadUrl: 'https://signed.example.com/download',
    });

    expect(getSignedUrl).toHaveBeenCalledTimes(2);
    expect(configService.get).toHaveBeenCalledWith(
      'AWS_S3_PRESIGN_TTL_SECONDS',
      300,
    );
  });

  it('rejects access when asset metadata is incomplete', async () => {
    await expect(
      service.createAccess({
        id: 'asset-2',
        storage_provider: 'S3',
        bucket: null,
        object_key: 'recordings/class-1/video.mp4',
        content_type: 'video/mp4',
        status: 'READY',
      }),
    ).rejects.toThrow(new ConflictException('Asset metadata is incomplete'));

    expect(getSignedUrl).not.toHaveBeenCalled();
  });

  it('rejects access when asset is not ready', async () => {
    await expect(
      service.createAccess({
        id: 'asset-3',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'recordings/class-1/video.mp4',
        content_type: 'video/mp4',
        status: 'PENDING',
      }),
    ).rejects.toThrow(new ConflictException('Asset is not ready for access'));
  });

  it('rejects access when AWS config is missing', async () => {
    configService.get.mockImplementation(
      (key: string, defaultValue?: number) => {
        if (key === 'AWS_S3_PRESIGN_TTL_SECONDS') {
          return defaultValue ?? 300;
        }

        return undefined;
      },
    );

    await expect(
      service.createAccess({
        id: 'asset-4',
        storage_provider: 'S3',
        bucket: 'kindermotion-assets',
        object_key: 'recordings/class-1/video.mp4',
        content_type: 'video/mp4',
        status: 'READY',
      }),
    ).rejects.toThrow(
      new ServiceUnavailableException('Asset access is not configured'),
    );
  });

  it('creates direct local dev URLs for LOCAL_DEV assets', async () => {
    await expect(
      service.createAccess({
        id: 'asset-5',
        storage_provider: 'LOCAL_DEV',
        bucket: null,
        object_key: 'raw-videos/classroom-1/video.mp4',
        content_type: 'video/mp4',
        status: 'READY',
      }),
    ).resolves.toEqual({
      previewUrl:
        'http://localhost:8001/media/raw-videos/classroom-1/video.mp4',
      downloadUrl:
        'http://localhost:8001/media/raw-videos/classroom-1/video.mp4',
      expiresAt: null,
    });

    expect(getSignedUrl).not.toHaveBeenCalled();
  });
});
