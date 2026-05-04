import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { TeacherAssetAccessView } from './interfaces/teacher-asset-access-view.interface';

type FileAssetAccessRecord = {
  id: string;
  storage_provider: string;
  bucket: string | null;
  object_key: string;
  content_type: string | null;
  status: string;
};

@Injectable()
export class TeacherAssetAccessService {
  constructor(private readonly configService: ConfigService) {}

  async createAccess(
    fileAsset: FileAssetAccessRecord,
  ): Promise<TeacherAssetAccessView> {
    if (fileAsset.status !== 'READY') {
      throw new ConflictException('Asset is not ready for access');
    }

    if (!fileAsset.storage_provider || !fileAsset.object_key.trim()) {
      throw new ConflictException('Asset metadata is incomplete');
    }

    if (fileAsset.storage_provider === 'LOCAL_DEV') {
      return this.createLocalDevAccess(fileAsset);
    }

    if (!fileAsset.bucket) {
      throw new ConflictException('Asset metadata is incomplete');
    }

    if (fileAsset.storage_provider !== 'S3') {
      throw new ConflictException(
        'Asset access is not available for current storage provider',
      );
    }

    const region = this.configService.get<string>('AWS_REGION');
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
    );
    const sessionToken = this.configService.get<string>('AWS_SESSION_TOKEN');
    const endpoint = this.configService.get<string>('AWS_S3_ENDPOINT_URL');
    const publicEndpoint = this.configService.get<string>(
      'AWS_S3_PUBLIC_ENDPOINT_URL',
    );
    const forcePathStyle = this.configService.get<boolean>(
      'AWS_S3_FORCE_PATH_STYLE',
      false,
    );

    if (!region || !accessKeyId || !secretAccessKey) {
      throw new ServiceUnavailableException('Asset access is not configured');
    }

    const expiresIn = this.configService.get<number>(
      'AWS_S3_PRESIGN_TTL_SECONDS',
      300,
    );
    const s3Client = new S3Client({
      region,
      ...(publicEndpoint || endpoint
        ? { endpoint: publicEndpoint ?? endpoint }
        : {}),
      forcePathStyle,
      credentials: {
        accessKeyId,
        secretAccessKey,
        ...(sessionToken ? { sessionToken } : {}),
      },
    });
    const previewCommand = new GetObjectCommand({
      Bucket: fileAsset.bucket,
      Key: fileAsset.object_key,
      ...(fileAsset.content_type
        ? { ResponseContentType: fileAsset.content_type }
        : {}),
    });
    const downloadCommand = new GetObjectCommand({
      Bucket: fileAsset.bucket,
      Key: fileAsset.object_key,
      ResponseContentDisposition: `attachment; filename="${this.getDownloadFilename(fileAsset)}"`,
      ...(fileAsset.content_type
        ? { ResponseContentType: fileAsset.content_type }
        : {}),
    });
    const [previewUrl, downloadUrl] = await Promise.all([
      getSignedUrl(s3Client, previewCommand, { expiresIn }),
      getSignedUrl(s3Client, downloadCommand, { expiresIn }),
    ]);

    return {
      previewUrl,
      downloadUrl,
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    };
  }

  private createLocalDevAccess(
    fileAsset: FileAssetAccessRecord,
  ): TeacherAssetAccessView {
    const baseUrl =
      this.configService.get<string>('LOCAL_ASSET_BASE_URL') ??
      'http://localhost:8001/media';

    if (!baseUrl) {
      throw new ServiceUnavailableException(
        'Local asset access is not configured',
      );
    }

    const assetUrl = `${baseUrl.replace(/\/+$/, '')}/${fileAsset.object_key.replace(/^\/+/, '')}`;

    return {
      previewUrl: assetUrl,
      downloadUrl: assetUrl,
      expiresAt: null,
    };
  }

  private getDownloadFilename(fileAsset: FileAssetAccessRecord) {
    const objectFilename =
      fileAsset.object_key
        .split('/')
        .filter(Boolean)
        .at(-1)
        ?.trim() || fileAsset.id;

    return objectFilename.replace(/["\\]/g, '_');
  }
}
