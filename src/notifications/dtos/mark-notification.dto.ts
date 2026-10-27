import { IsIn } from "class-validator";

export class MarkNotificationDto {
  @IsIn(["READ", "DISMISS"]) action!: "READ" | "DISMISS";
}
