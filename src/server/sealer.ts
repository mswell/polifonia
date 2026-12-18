import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/** AES-256-GCM with a key derived from POLIFONIA_SECRET. `open` returns null when the secret changed. */
export function sealer(secret: string, purpose = "credentials") {
  const key = Buffer.from(hkdfSync("sha256", secret, "polifonia", purpose, 32));
  return {
    seal(text: string) {
      const iv = randomBytes(12);
      const c = createCipheriv("aes-256-gcm", key, iv);
      const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
    },
    open(sealed: string): string | null {
      try {
        const raw = Buffer.from(sealed, "base64");
        const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
        d.setAuthTag(raw.subarray(12, 28));
        return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
      } catch {
        return null;
      }
    },
  };
}
