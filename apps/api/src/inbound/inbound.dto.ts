import { Type } from "class-transformer";
import {
	IsBoolean,
	IsEmail,
	IsNumber,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
	MinLength,
} from "class-validator";

export class FormIngressDto {
	@IsString()
	@MinLength(1)
	@MaxLength(200)
	name!: string;

	@IsEmail()
	@MaxLength(320)
	email!: string;

	@IsOptional()
	@IsString()
	@MaxLength(200)
	company?: string;

	@IsString()
	@MinLength(1)
	@MaxLength(5000)
	message!: string;

	@IsBoolean()
	consentMarketing!: boolean;

	@IsOptional()
	@IsBoolean()
	consentChat?: boolean;

	@IsOptional()
	@IsString()
	@MaxLength(2000)
	pageUrl?: string;
}

export class CsatDto {
	@IsString()
	@MinLength(1)
	@MaxLength(320)
	email!: string;

	@Type(() => Number)
	@IsNumber()
	@Min(0)
	@Max(10)
	score!: number;

	@IsOptional()
	@IsString()
	@MaxLength(2000)
	comment?: string;

	@IsOptional()
	@IsString()
	@MaxLength(64)
	traceId?: string;
}

export class BookingDto {
	@IsString()
	@MinLength(1)
	@MaxLength(200)
	name!: string;

	@IsEmail()
	@MaxLength(320)
	email!: string;

	@IsString()
	start!: string;

	@IsOptional()
	@IsBoolean()
	consentMarketing?: boolean;
}
