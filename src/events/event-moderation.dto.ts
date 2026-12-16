import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateEventReportDto {
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  reason!: string;
}

export class CreateEventReviewDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  targetId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
