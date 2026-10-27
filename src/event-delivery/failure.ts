export class DeliveryFailure extends Error {
  constructor(
    public readonly code: string,
    public readonly permanent: boolean,
  ) {
    super(code);
  }
}
