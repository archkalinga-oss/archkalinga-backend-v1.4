import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../../database/database.js';
import { Storage } from '../../../file-storage/storage.js';
import { createPackage } from './create-package.js';
import type { PackageDto } from '../dtos/package.dto.js';
import type { PackageFile } from '../interfaces/package-file.js';

@Injectable()
export class PackagesService {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Storage) private readonly storage: Storage,
  ) {}

  create(
    projectId: string,
    userId: string,
    input: PackageDto,
    files: PackageFile[],
  ) {
    return createPackage(
      this.database,
      this.storage,
      projectId,
      userId,
      input,
      files,
    );
  }
}
