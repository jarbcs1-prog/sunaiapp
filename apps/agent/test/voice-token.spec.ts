import { describe, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import {
  voiceFromToken,
  voiceToken,
  twilioSignatureValid,
} from "../agent/channels/voice";

const CALL_ID = "cm1234567890abcdef";

describe("voiceFromToken", () => {
  it("reads back a token this channel minted", () => {
    expect(voiceFromToken(voiceToken(CALL_ID))).toBe(CALL_ID);
  });

  it("reads the token as the channel context presents it", () => {
    expect(voiceFromToken(`voice:${voiceToken(CALL_ID)}`)).toBe(CALL_ID);
  });

  it("ignores a token that is not a voice call", () => {
    expect(voiceFromToken("crm:task:task-123")).toBeNull();
    expect(
      voiceFromToken("eve:9ebb3820-ee00-4f35-bd38-d5147b89bd71"),
    ).toBeNull();
    expect(voiceFromToken(undefined)).toBeNull();
    expect(voiceFromToken("voice:")).toBeNull();
  });
});

describe("twilioSignatureValid", () => {
  function sign(
    url: string,
    params: Record<string, string>,
    token: string,
  ): string {
    const keys = Object.keys(params).sort();
    const payload =
      url + keys.map((key) => `${key}${params[key] ?? ""}`).join("");
    return createHmac("sha1", token).update(payload, "utf8").digest("base64");
  }

  it("accepts a correctly signed request", () => {
    const url = "https://demo.example.com/internal/voice/events";
    const params = {
      CallSid: "CA123",
      CallStatus: "in-progress",
      From: "+15550001111",
      To: "+15552223333",
    };
    const sig = sign(url, params, "token-123");
    expect(twilioSignatureValid(url, params, sig, "token-123")).toBe(true);
  });

  it("rejects a tampered signature", () => {
    const url = "https://demo.example.com/internal/voice/events";
    const params = { CallSid: "CA123", CallStatus: "in-progress" };
    const sig = sign(url, params, "token-123");
    expect(
      twilioSignatureValid(
        url,
        { ...params, CallStatus: "completed" },
        sig,
        "token-123",
      ),
    ).toBe(false);
  });
});
