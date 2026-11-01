export class BackgroundJobFailure extends Error {
  constructor(
    public readonly code: string,
    public readonly permanent: boolean,
  ) {
    super(code);
  }
}
