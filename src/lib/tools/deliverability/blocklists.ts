/**
 * Domain blocklists the checker can query by DNS. Every provider is off
 * unless its env flag is "true" (see `isBlocklistProviderEnabled()`): most
 * refuse or mis-answer queries that arrive through shared cloud resolvers,
 * so by default the checker points people to check.spamhaus.org instead.
 */

export const SPAMHAUS_CHECK_URL = "https://check.spamhaus.org/";

export type BlocklistState = "clean" | "listed" | "error";

export interface BlocklistProvider {
  id: string;
  name: string;
  /** Queried as `<domain>.<zone>` for an A record. */
  zone: string;
  /** Env flag that switches the provider on. */
  flag: string;
  /** What the A record answer means. */
  interpret: (addresses: string[]) => BlocklistState;
}

export const BLOCKLIST_PROVIDERS: BlocklistProvider[] = [
  {
    id: "spamhaus-dbl",
    name: "Spamhaus DBL",
    zone: "dbl.spamhaus.org",
    flag: "TOOLS_BLOCKLIST_SPAMHAUS_DBL",
    // 127.0.1.x is a listing; 127.255.255.x means the query itself was refused.
    interpret: (addresses) => {
      if (addresses.some((address) => address.startsWith("127.255.255."))) return "error";
      return addresses.some((address) => address.startsWith("127.0.1.")) ? "listed" : "clean";
    },
  },
  {
    id: "surbl",
    name: "SURBL",
    zone: "multi.surbl.org",
    flag: "TOOLS_BLOCKLIST_SURBL",
    // 127.0.0.1 means access was blocked; any other 127.0.0.x is a listing.
    interpret: (addresses) => {
      if (addresses.includes("127.0.0.1")) return "error";
      return addresses.some((address) => address.startsWith("127.0.0.")) ? "listed" : "clean";
    },
  },
];
