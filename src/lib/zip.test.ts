// @vitest-environment node
// Reads the zip back with Python's zipfile, an unzip independent of ours: the runner needs python3
// (GitHub's ubuntu-latest has it).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { crc32, zipOne } from "./zip";

describe("zipOne (I3's pocket-data.zip)", () => {
  it("crc32 matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("makes a zip that unzip reads back to the same file", () => {
    const text = JSON.stringify({ hello: "世界", n: [1, 2, 3] });
    const dir = mkdtempSync(join(tmpdir(), "zip-"));
    writeFileSync(join(dir, "a.zip"), zipOne("pocket-data.json", text, new Date("2026-12-23T10:20:30Z")));
    const listed = execFileSync("python3", ["-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.namelist());print(z.testzip());sys.stdout.write(z.read('pocket-data.json').decode())", join(dir, "a.zip")]).toString();
    expect(listed).toBe(`['pocket-data.json']\nNone\n${text}`);
    expect(readFileSync(join(dir, "a.zip")).subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 3, 4]));
  });
});
