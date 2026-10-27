export interface ResponseSchema {
  $ref?: string;
  type?: string;
  format?: string;
  enum?: unknown[];
  properties?: Record<string, ResponseSchema>;
  required?: string[];
  items?: ResponseSchema;
  anyOf?: ResponseSchema[];
  additionalProperties?: boolean | ResponseSchema;
}
