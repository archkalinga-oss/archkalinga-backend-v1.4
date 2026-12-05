export interface Environment {
  nodeEnvironment: string;
  port: number;
  host: string;
  webOrigin: string;
  webOrigins: string[];
  trustedProxyAddresses: string[];
  jwtSecret: string;
  jwtIssuer: string;
  jwtAudience: string;
  s3Bucket: string;
  s3Region: string;
  s3Endpoint?: string;
  emailProvider: 'test' | 'resend';
  resendApiKey?: string;
  emailFrom: string;
}
