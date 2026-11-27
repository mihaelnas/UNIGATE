
import { createHmac } from "node:crypto";

export function hashCredential(value) {
  const pepper = process.env.CREDENTIAL_PEPPER;

  if (!pepper || pepper.length < 32) {
    throw new Error(
      "La clé CREDENTIAL_PEPPER est absente ou insuffisante."
    );
  }

  return createHmac("sha256", pepper)
    .update(value, "utf8")
    .digest("hex");
}
