export interface UploadedTaskFile {
  storageKey: string;
  fileKey: string;
  name: string;
  contentType: string;
  byteSize: number;
  sha256: string;
}
