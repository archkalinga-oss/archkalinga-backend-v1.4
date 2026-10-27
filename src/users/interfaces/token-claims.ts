export interface TokenClaims {
  sub: string;
  sid: string;
  kind: "access" | "refresh" | "otp";
  generation: number;
}
