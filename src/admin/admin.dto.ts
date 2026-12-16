import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ResolveReportDto {
  @IsString()
  @MaxLength(2000)
  adminNote!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(20)
  status!: string;
}

export class ResolveFeedbackDto {
  @IsString()
  @MinLength(4)
  @MaxLength(20)
  status!: string;
}
