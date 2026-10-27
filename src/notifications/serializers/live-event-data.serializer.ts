import { Exclude, Expose } from "class-transformer";

/** SSE envelopes intentionally carry reconciliation hints only, never raw database rows. */
@Exclude()
export class LiveEventDataSerializer {
  @Expose() version!: number;
  @Expose() eventId!: string;
  @Expose() kind!: "RECONCILE" | "SESSION_ENDED" | "RECONNECT_REQUIRED";
  @Expose() scope!: "AUTHORIZED_VIEWS_AND_INBOX" | "ALL_CACHED_VIEWS";
  @Expose() clearUnauthorizedViews?: boolean;
  @Expose() refetchOnReconnect?: boolean;
  @Expose() clear?: boolean;
}
