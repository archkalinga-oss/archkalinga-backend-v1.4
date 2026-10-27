import { Transform, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Matches,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";
import type {
  RequestAction,
  RequestStatus,
} from "../workflows/change-request.workflow.js";

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class CreateChangeRequestDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(10000) reason!: string;
  @IsIn(["SCOPE", "TIME", "COST", "QUALITY", "OTHER"]) impactType!: string;
  @IsIn(["LOW", "NORMAL", "HIGH", "URGENT"]) priority = "NORMAL";
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-1e12)
  @Max(1e12)
  costImpact: number | null = null;
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(-10000)
  @Max(10000)
  timeImpactDays: number | null = null;
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  proposedChanges!: string;
  @IsOptional() @IsUUID() checklistItemId: string | null = null;
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  documentIds: string[] = [];
  @IsString() @MinLength(8) @MaxLength(200) idempotencyKey!: string;
}

export class ChangeRequestActionDto {
  @IsIn([
    "ASSIGN_REVIEWER",
    "REVIEW",
    "RESOLVE",
    "REOPEN",
    "ESCALATE",
    "SUBMIT_REVISION",
  ])
  action!: RequestAction;
  @IsInt() @Min(1) expectedRevision!: number;
  @IsString() @MinLength(8) @MaxLength(200) idempotencyKey!: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(5000) reason!: string;
  @ValidateIf((dto) => dto.action === "ASSIGN_REVIEWER")
  @IsUUID()
  reviewerUserId?: string;
  @ValidateIf((dto) => dto.action === "REVIEW" || dto.action === "RESOLVE")
  @IsIn(["APPROVED", "REJECTED", "RETURNED_FOR_REVISION", "CANCELLED"])
  decision?: RequestStatus;
  @ValidateIf((dto) => dto.action === "SUBMIT_REVISION")
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  proposedChanges?: string;
}

export class AddRequestMessageDto {
  @IsInt() @Min(1) expectedRevision!: number;
  @Transform(trim) @IsString() @MaxLength(20000) body = "";
  @IsString() @MinLength(8) @MaxLength(200) idempotencyKey!: string;
}

export class EditRequestMessageDto {
  @IsInt() @Min(1) expectedRevision!: number;
  @IsString() @MinLength(8) @MaxLength(200) idempotencyKey!: string;
  @ValidateIf((dto) => dto.body !== null)
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(20000)
  body!: string | null;
}

export class ChangeRequestListDto {
  @IsOptional() @IsUUID() taskId?: string;
  @Type(() => Number) @IsInt() @Min(0) offset = 0;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 50;
  @IsOptional() @IsString() @MaxLength(300) search?: string;
  @IsOptional()
  @IsIn([
    "NEW",
    "UNDER_REVIEW",
    "ESCALATED",
    "APPROVED",
    "REJECTED",
    "RETURNED_FOR_REVISION",
    "CANCELLED",
  ])
  status?: RequestStatus;
  @IsIn(["createdAt", "updatedAt", "title"]) sortBy:
    "createdAt" | "updatedAt" | "title" = "createdAt";
  @IsIn(["asc", "desc"]) sortOrder: "asc" | "desc" = "desc";
}

export class UploadRequestFileDto extends AddRequestMessageDto {
  @IsString() @MinLength(1) @MaxLength(255) fileName!: string;
  @IsString()
  @Matches(/^[\w.+-]+\/[\w.+-]+$/)
  @MaxLength(200)
  contentType!: string;
  @IsString()
  @Matches(/^[A-Za-z0-9+/]+={0,2}$/)
  @MinLength(1)
  @MaxLength(14000000)
  bytesBase64!: string;
}
