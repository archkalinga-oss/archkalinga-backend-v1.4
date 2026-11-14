/** Public source identifiers used to authorize a referenced starter file. */
export interface ITaskDocumentSourceReference {
  mode?: 'UPLOAD' | 'FROM_DELIVERABLE';
  sourceAttachmentId?: string;
  sourceDocumentId?: string;
  sourceTaskId?: string;
}
