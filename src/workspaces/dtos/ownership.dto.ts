import { IsInt, IsString, IsUUID, Length, Min } from "class-validator";

export class OwnershipDto {
  @IsUUID() successorUserId!: string;
  @IsInt() @Min(1) expectedRevision!: number;
  @IsInt() @Min(1) successorExpectedRevision!: number;
  @IsString() @Length(1, 200) idempotencyKey!: string;
}
