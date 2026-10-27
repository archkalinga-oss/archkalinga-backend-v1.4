import { Type, Transform } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  ValidateIf,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CollaborationPageDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(100000) offset = 0;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 30;
}

export class ProjectViewDto extends CollaborationPageDto {
  @IsOptional()
  @IsIn(["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"])
  stage?: string;
  @IsOptional() @IsUUID() statusId?: string;
  @IsOptional() @IsUUID() taskTypeId?: string;
  @IsOptional() @IsUUID() priorityId?: string;
  @IsOptional() @IsUUID() severityId?: string;
  @IsOptional() @IsUUID() labelId?: string;
  @IsOptional() @IsUUID() assigneeUserId?: string;
  @IsOptional() @IsUUID() assigneeMembershipId?: string;
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @MaxLength(200)
  search?: string;
  @IsIn(["rank", "title", "createdAt"]) sortBy: "rank" | "title" | "createdAt" =
    "rank";
  @IsIn(["asc", "desc"]) sortOrder: "asc" | "desc" = "asc";
}

export class TaskSearchDto extends CollaborationPageDto {
  @IsString() @MinLength(1) @MaxLength(200) q!: string;
}

export class AddTaskCommentDto {
  @IsString() @MinLength(8) @MaxLength(200) idempotencyKey!: string;
  @IsString() @MinLength(1) @MaxLength(10000) body!: string;
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsUUID()
  parentCommentId?: string;
}

export class UpdateTaskCommentDto {
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body?: string;
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsBoolean()
  deleted?: boolean;
  @IsInt() @Min(1) expectedRevision!: number;
}
