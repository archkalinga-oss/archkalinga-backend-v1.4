import { Type, Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  ValidateIf,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class ListFilterDto {
  @Type(() => Number) @IsInt() @Min(0) @Max(100000) offset = 0;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(200)
  search?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsIn(["name", "createdAt"])
  sort: "name" | "createdAt" = "name";
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsIn(["ASC", "DESC"])
  direction: "ASC" | "DESC" = "ASC";
}

export class PageDto extends ListFilterDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 100;
}

export class MemberPageDto extends ListFilterDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(200) limit = 200;
}

export class DefinitionPageDto extends ListFilterDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(500) limit = 500;
}

export class CreateWorkspaceDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name!: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  discoveryEnabled?: boolean;
}

export class UpdateWorkspaceDto {
  @IsInt() @Min(1) expectedRevision!: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 160)
  name?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  discoveryEnabled?: boolean;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  archived?: boolean;
}

export class MemberDto {
  @IsInt() @Min(1) expectedRevision!: number;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsUUID()
  roleId?: string;
  @ValidateIf((_object: unknown, value: unknown) => value !== undefined)
  @IsBoolean()
  active?: boolean;
}

export class RoleDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(1, 80)
  name!: string;
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsIn(
    [
      "workspace.manage",
      "projects.create",
      "projects.manage",
      "members.manage",
      "roles.manage",
      "tasks.read_all",
      "tasks.create",
      "configuration.manage",
      "scheduling.manage",
    ],
    { each: true },
  )
  permissions!: string[];
}

export class UpdateRoleDto extends RoleDto {
  @IsInt() @Min(1) expectedRevision!: number;
}

export class RevisionDto {
  @IsInt() @Min(1) expectedRevision!: number;
}

export class InvitationDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
  @IsUUID() roleId!: string;
}

export class InvitationDecisionDto {
  @IsString() @Length(20, 200) token!: string;
  @IsBoolean() accept!: boolean;
}
