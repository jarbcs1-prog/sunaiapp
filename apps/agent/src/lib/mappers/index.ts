import { ServiceConsultationMapper } from "./service-consultation-mapper.js";
import { ComplaintRecoveryMapper } from "./complaint-recovery-mapper.js";
import { AppointmentBookingMapper } from "./appointment-booking-mapper.js";
import { NewInquiryMapper } from "./new-inquiry-mapper.js";
import { PricingRequestMapper } from "./pricing-request-mapper.js";
import { LeadQualificationMapper } from "./lead-qualification-mapper.js";
import { ExistingCustomerMapper } from "./existing-customer-mapper.js";
import { AfterHoursCallbackMapper } from "./after-hours-callback-mapper.js";
import { CallTypeMapper } from "./types.js";

export const mappers: CallTypeMapper[] = [
	new ServiceConsultationMapper(),
	new ComplaintRecoveryMapper(),
	new AppointmentBookingMapper(),
	new NewInquiryMapper(),
	new PricingRequestMapper(),
	new LeadQualificationMapper(),
	new ExistingCustomerMapper(),
	new AfterHoursCallbackMapper(),
];

export function getMapper(callType: string): CallTypeMapper | undefined {
	return mappers.find((m) => m.callType === callType);
}

export function getIntakeSchemaForCallType(
	callType: string,
): string | undefined {
	return getMapper(callType)?.intakeSchema;
}
