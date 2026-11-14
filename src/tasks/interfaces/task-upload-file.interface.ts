export interface ITaskUploadFile {
  fileKey: string;
  name: string;
  contentType: string;
  bytes: Buffer;
}
