import { Injectable } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { readEnvironment } from '../../configuration/environment.js';

@Injectable()
export class Storage {
  private readonly config = readEnvironment();

  private readonly s3 = new S3Client({
    region: this.config.s3Region,
    endpoint: this.config.s3Endpoint,
    forcePathStyle: Boolean(this.config.s3Endpoint),
  });

  async put(key: string, bytes: Buffer, contentType: string): Promise<void> {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.config.s3Bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
        IfNoneMatch: '*',
      }),
    );
  }

  async get(key: string) {
    return this.s3.send(
      new GetObjectCommand({ Bucket: this.config.s3Bucket, Key: key }),
    );
  }

  async remove(key: string): Promise<void> {
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.config.s3Bucket, Key: key }),
    );
  }
}
