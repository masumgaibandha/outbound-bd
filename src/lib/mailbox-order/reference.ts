import "server-only";

import { randomInt } from "node:crypto";

/** No 0/O or 1/I, so a reference read aloud or copied by hand stays right. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** "MO-7F3K2Q": the order reference on the timeline, both emails and the invoice. 32^6, about a billion values. */
export function newMailboxOrderReference(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `MO-${code}`;
}

export const MAILBOX_ORDER_REFERENCE_PATTERN = /^MO-[2-9A-HJ-NP-Z]{6}$/;
