import { describe, expect, it } from "vitest";
import {
  decryptBackup,
  deriveKey,
  encryptBackup,
  newSalt,
  parseEncryptedBackup,
  WrongPasswordError,
} from "./backup-crypto";

describe("backup encryption", () => {
  it("round-trips with the right password and hides the content", async () => {
    const salt = newSalt();
    const key = await deriveKey("correct horse", salt, 1000);
    const file = await encryptBackup('{"habits":["Drink water"]}', key, salt, 1000);
    const text = JSON.stringify(file);
    expect(text).not.toContain("Drink water");
    const parsed = parseEncryptedBackup(text);
    const again = await deriveKey("correct horse", parsed.kdf.salt, parsed.kdf.iterations);
    expect(await decryptBackup(parsed, again)).toBe('{"habits":["Drink water"]}');
  });

  it("rejects a wrong password", async () => {
    const salt = newSalt();
    const file = await encryptBackup("x", await deriveKey("one", salt, 1000), salt, 1000);
    await expect(decryptBackup(file, await deriveKey("two", salt, 1000))).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
  });

  it("refuses files that aren't habit backups", () => {
    expect(() => parseEncryptedBackup('{"habits":[]}')).toThrow();
  });
});
