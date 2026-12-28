import { describe, expect, it } from "vitest";
import { searchZones, zoneLabel } from "./zoneName";

describe("zoneLabel (I1, I9)", () => {
  it("names a country's zone by the country, with its city and offset; 'now' when it changes in summer", () => {
    expect(zoneLabel("Europe/London", "en-GB", new Date("2026-12-23T12:00:00Z"))).toEqual({ name: "UK time", city: "London", offset: "GMT now" });
    expect(zoneLabel("Europe/London", "en-GB", new Date("2026-07-01T12:00:00Z"))).toEqual({ name: "UK time", city: "London", offset: "GMT+1 now" });
    expect(zoneLabel("Asia/Taipei", "en-GB", new Date("2026-12-23T12:00:00Z"))).toEqual({ name: "Taiwan time", city: "Taipei", offset: "GMT+8" });
  });

  it("in Chinese: 英國時間, 台灣時間, and 目前 before a summer-changing offset", () => {
    expect(zoneLabel("Europe/London", "zh-TW", new Date("2026-12-23T12:00:00Z"))).toEqual({ name: "英國時間", city: "倫敦", offset: "目前 GMT" });
    expect(zoneLabel("Asia/Taipei", "zh-TW", new Date("2026-12-23T12:00:00Z"))).toEqual({ name: "台灣時間", city: "台北", offset: "GMT+8" });
  });

  it("any other zone is named by its city", () => {
    expect(zoneLabel("America/Argentina/Buenos_Aires", "en-GB", new Date("2026-12-23T12:00:00Z"))).toEqual({ name: "Buenos Aires time", city: "Buenos Aires", offset: "GMT-3" });
    expect(zoneLabel("UTC", "en-GB", new Date("2026-12-23T12:00:00Z")).name).toBe("UTC time");
  });
});

describe("searchZones (I9's Search by city)", () => {
  const zones = ["Europe/London", "Asia/Taipei", "America/New_York", "America/Argentina/Buenos_Aires", "Asia/Tokyo"];
  it("finds cities by any part of their name, ignoring case and underscores", () => {
    expect(searchZones(zones, "new y")).toEqual(["America/New_York"]);
    expect(searchZones(zones, "aires")).toEqual(["America/Argentina/Buenos_Aires"]);
    expect(searchZones(zones, "TOK")).toEqual(["Asia/Tokyo"]);
  });
  it("finds a zone by its country's name too, and nothing for an empty search", () => {
    expect(searchZones(zones, "taiwan")).toEqual(["Asia/Taipei"]);
    expect(searchZones(zones, "  ")).toEqual([]);
  });
});
