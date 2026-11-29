import { describe, expect, it } from "bun:test";
import { namesMatch } from "../agent/lib/names";
import { extractSocialUrls, parseSocialUrl } from "../agent/lib/socials";

describe("parseSocialUrl", () => {
	it("reads a profile on either X hostname", () => {
		expect(parseSocialUrl("https://x.com/jordansample")).toEqual({
			network: "x",
			handle: "jordansample",
			url: "https://x.com/jordansample",
		});
		expect(parseSocialUrl("https://twitter.com/JordanSample")?.url).toBe(
			"https://x.com/JordanSample",
		);
		expect(parseSocialUrl("https://mobile.twitter.com/@jordan")?.handle).toBe(
			"jordan",
		);
	});

	it("refuses a deep link, which is where most wrong handles come from", () => {
		expect(parseSocialUrl("https://x.com/someone/status/1234")).toBeNull();
		expect(parseSocialUrl("https://github.com/someone/some-repo")).toBeNull();
	});

	it("refuses site paths that parse like a username", () => {
		expect(parseSocialUrl("https://github.com/pricing")).toBeNull();
		expect(parseSocialUrl("https://github.com/orgs")).toBeNull();
		expect(parseSocialUrl("https://x.com/settings")).toBeNull();
		expect(parseSocialUrl("https://x.com/i")).toBeNull();
	});

	it("refuses handles neither network could issue", () => {
		expect(parseSocialUrl("https://x.com/waytoolongforanxhandle")).toBeNull();
		expect(parseSocialUrl("https://github.com/-jordan")).toBeNull();
		expect(parseSocialUrl("https://github.com/jordan--sample")).toBeNull();
	});

	it("ignores anything that is not one of the two networks", () => {
		expect(parseSocialUrl("https://linkedin.com/in/jordansample")).toBeNull();
		expect(parseSocialUrl("not a url")).toBeNull();
		expect(parseSocialUrl("")).toBeNull();
	});
});

describe("extractSocialUrls", () => {
	it("pulls profiles out of prose and citations, deduplicated", () => {
		const found = extractSocialUrls([
			"You can find him at https://github.com/jordansample and https://x.com/jordansample.",
			"https://github.com/jordansample",
			"https://github.com/jordansample/crm",
		]);

		expect(found.map((f) => f.url)).toEqual([
			"https://github.com/jordansample",
			"https://x.com/jordansample",
		]);
	});

	it("finds nothing in an answer that cites nothing", () => {
		expect(extractSocialUrls(["I could not find a GitHub profile."])).toEqual(
			[],
		);
	});
});

describe("namesMatch", () => {
	it("accepts the same person written two ways", () => {
		expect(namesMatch("Jordan Sample", "Jordan Sample")).toBe(true);
		expect(namesMatch("Jordan J. Sample", "Jordan Sample")).toBe(true);
		expect(namesMatch("jordan sample", "Jordan Sample")).toBe(true);
	});

	it("rejects a near miss", () => {
		expect(namesMatch("Jordan Carter", "Jordan Sample")).toBe(false);
		expect(namesMatch("Louise Sample", "Jordan Sample")).toBe(false);
	});

	it("rejects a first name on its own", () => {
		expect(namesMatch("Jordan", "Jordan Sample")).toBe(false);
		expect(namesMatch(null, "Jordan Sample")).toBe(false);
	});
});
