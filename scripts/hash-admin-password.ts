/**
 * Makes the value for the `ADMIN_PASSWORD_HASH` env var.
 *
 *   npm run admin:hash-password
 *
 * Asks for the password twice with hidden input (nothing is echoed, nothing
 * lands in shell history), then prints only the hash on stdout. Prompts and
 * errors go to stderr. Nothing is stored or sent anywhere. Piped input
 * (not a terminal) reads the first line, without the second prompt.
 *
 * Runs with Node's own TypeScript support (Node 22.18 or newer), so it
 * imports `password.ts` by relative path with its extension.
 */
import { MIN_PASSWORD_LENGTH, hashPassword } from "../src/lib/agency-admin/password.ts";

function readHidden(prompt: string): Promise<string> {
  const stdin = process.stdin;
  process.stderr.write(prompt);

  if (!stdin.isTTY) {
    return new Promise((resolve) => {
      let buffer = "";
      stdin.setEncoding("utf8");
      stdin.on("data", (chunk: string) => {
        buffer += chunk;
      });
      stdin.on("end", () => {
        process.stderr.write("\n");
        resolve(buffer.split(/\r?\n/)[0] ?? "");
      });
    });
  }

  return new Promise((resolve) => {
    let value = "";
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();

    const finish = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      process.stderr.write("\n");
      resolve(value);
    };

    function onData(chunk: string) {
      for (const char of chunk) {
        if (char === "\r" || char === "\n" || char === "\u0004") {
          finish();
          return;
        }
        if (char === "\u0003") {
          stdin.setRawMode(false);
          process.stderr.write("\nCancelled.\n");
          process.exit(130);
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += char;
      }
    }

    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  const password = await readHidden("Admin password: ");
  if (password.length < MIN_PASSWORD_LENGTH) {
    process.stderr.write(`Use at least ${MIN_PASSWORD_LENGTH} characters.\n`);
    process.exit(1);
  }
  if (process.stdin.isTTY) {
    const repeated = await readHidden("Repeat the password: ");
    if (repeated !== password) {
      process.stderr.write("The two passwords don't match.\n");
      process.exit(1);
    }
  }
  const hash = await hashPassword(password);
  process.stdout.write(`${hash}\n`);
}

main().catch(() => {
  process.stderr.write("Could not hash the password.\n");
  process.exit(1);
});
