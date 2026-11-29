import type { RouterInput } from "../src/inbound/router";
import { planIntent } from "../src/inbound/router";

const baseCustomer: RouterInput["customer"] = {
	isAuthenticated: false,
	lifecycleStage: "visitor",
	consentMarketing: true,
	consentChat: true,
	hasOpenSupportTicket: false,
};

const EN_EXAMPLES: Array<{ message: string; expect: string }> = [
	{ message: "Does Sunai support SSO?", expect: "product_information" },
	{ message: "Can you integrate with HubSpot?", expect: "product_information" },
	{
		message: "What are the pricing tiers for Sunai?",
		expect: "pricing_inquiry",
	},
	{ message: "How much does Enterprise cost?", expect: "pricing_inquiry" },
	{ message: "We want a demo for our 30-person team", expect: "demo_request" },
	{ message: "Can we schedule a demo next week?", expect: "demo_request" },
	{
		message: "We have 40 people in RevOps and want to evaluate CRM tools",
		expect: "lead_qualification",
	},
	{
		message: "We're a 25-person sales team looking at options",
		expect: "lead_qualification",
	},
	{
		message: "Our Gmail sync stopped working this morning",
		expect: "support_issue",
	},
	{ message: "Contacts are not importing into Sunai", expect: "support_issue" },
	{ message: "We need to cancel our contract", expect: "account_action" },
	{
		message: "Please delete our account and all data",
		expect: "account_action",
	},
	{ message: "Send us your DPA before we sign", expect: "security_or_legal" },
	{
		message: "We had a security breach last week, need help",
		expect: "security_or_legal",
	},
	{ message: "Your onboarding was really smooth, thanks", expect: "feedback" },
	{ message: "The support agent was unhelpful and rude", expect: "feedback" },
	{ message: "I need help", expect: "unclear" },
	{ message: "Tell me about it", expect: "unclear" },
	{
		message: "Does it work with Salesforce and Pipedrive?",
		expect: "product_information",
	},
	{ message: "Do you offer a free trial?", expect: "pricing_inquiry" },
];

const RO_EXAMPLES: Array<{ message: string; expect: string }> = [
	{
		message: "Sunai acceptă autentificare SSO?",
		expect: "product_information",
	},
	{ message: "Ce planuri de preț aveți?", expect: "pricing_inquiry" },
	{ message: "Cât costă planul Enterprise?", expect: "pricing_inquiry" },
	{
		message: "Vrem un demo pentru echipa noastră de 30 de persoane",
		expect: "demo_request",
	},
	{
		message: "Putem programa un demo săptămâna viitoare?",
		expect: "demo_request",
	},
	{
		message: "Suntem 25 de persoane în echipă și căutăm un CRM",
		expect: "lead_qualification",
	},
	{
		message: "Sincronizarea cu Gmail nu mai funcționează din această dimineață",
		expect: "support_issue",
	},
	{ message: "Contactele nu se mai importă", expect: "support_issue" },
	{ message: "Vrem să reziliem contractul", expect: "account_action" },
	{
		message: "Trimiteți-ne DPA-ul înainte de semnare",
		expect: "security_or_legal",
	},
];

async function run() {
	const language = process.env.INBOUND_EVAL_LANGUAGE ?? "en";
	const examples = language === "ro" ? RO_EXAMPLES : EN_EXAMPLES;

	let correct = 0;
	const misses: Array<{ message: string; expect: string; got: string }> = [];

	for (const example of examples) {
		const plan = await planIntent({
			eventId: "evt_eval",
			traceId: "trace_eval",
			channel: "form",
			message: example.message,
			customer: baseCustomer,
			language: language as "en" | "ro",
		});
		const got = plan.primary_intent;
		if (got === example.expect) {
			correct += 1;
		} else {
			misses.push({ message: example.message, expect: example.expect, got });
		}
	}

	console.log(
		`\nIntent accuracy (${language}): ${correct}/${examples.length} = ${Math.round((correct / examples.length) * 100)}%`,
	);
	for (const miss of misses) {
		console.log(
			`  MISS expect=${miss.expect} got=${miss.got} :: ${miss.message}`,
		);
	}
	process.exit(0);
}

void run();
