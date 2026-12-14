// ─────────────────────────────────────────────────────────────────────────────
// fake-stdio-server.mjs — the stdio half every stand-in `gs-admin` shares
//
// The CLI's `--mcp` server speaks newline-delimited JSON-RPC over stdio and
// runs each tool call through the SAME handler the command line runs. A fake
// that speaks both ways therefore needs two things and no more, and both live
// here so that no fake grows its own copy:
//   toolCallToArgv   a tool call turned back into the argv the same catalog
//                    action takes on the command line (the fake then answers
//                    that argv from its ONE source of payloads);
//   serveStdio       the read loop: the handshake, then each tool call handed
//                    to the fake.
// Used by fixtures/fake-gs-admin.mjs (the describe suites) and
// fixtures/engagement/fake-gs-admin.mjs (the engagement suites).
//
// Zero dependencies — Node built-ins only.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A tool call back to the argv of the same catalog action: `--json <shortPath
 * words> <flag> <value> …`, flags in the order the arguments arrived. A suite
 * whose spawn line is spelled the same way gets byte-equal argv on both routes.
 * @param {*} catalog  the catalog whose `mcpTool`, `shortPath` and flag `name`/`flag`/`type` map the call
 * @param {string} name @param {Record<string, unknown>} args
 * @param {(msg: string, code: number) => never} harnessFault  a harness fault, never a CLI behaviour
 * @returns {?string[]} null when the catalog names no such tool
 */
export function toolCallToArgv(catalog, name, args, harnessFault) {
  const cmd = (catalog.commands ?? []).find((c) => c.mcpTool === name);
  if (!cmd) return null;
  const argv = ["--json", ...String(cmd.shortPath ?? cmd.path).split(" ")];
  for (const [k, v] of Object.entries(args ?? {})) {
    const f = (cmd.flags ?? []).find((x) => x.name === k);
    if (!f) return harnessFault(`tool ${name} was sent argument "${k}", which the catalog does not declare for it`, 96);
    // An array or an object arrives as that JSON value (the tool's schema
    // types it so) and stands on the command line as its JSON text.
    if (f.type === "array" || f.type === "object") {
      const isIt = f.type === "array" ? Array.isArray(v) : v !== null && typeof v === "object" && !Array.isArray(v);
      if (!isIt) return harnessFault(`tool ${name} argument "${k}" did not arrive as one ${f.type}; the catalog types it ${f.type}`, 96);
      argv.push(f.flag, JSON.stringify(v));
      continue;
    }
    // The CLI's server validates each argument against the action's schema
    // (options.js inputSchemaToZod): a string for an integer is refused
    // there. Here a wrong type is a harness fault, so a transport that
    // stops typing its arguments cannot pass.
    const want = f.type === "integer" ? "number" : f.type === "boolean" ? "boolean" : "string";
    if (typeof v !== want) return harnessFault(`tool ${name} argument "${k}" arrived as ${typeof v}; the catalog types it ${f.type}`, 96);
    // A default-true boolean spelled `--no-<name>` is on the command line
    // when its argument is FALSE (the CLI's flag layer, oclif allowNo: read
    // in oclif-flags.js at 1.0.14); every other boolean when it is true.
    const negated = f.type === "boolean" && f.default === true && /^--no-/.test(String(f.flag));
    if (f.type === "boolean") { if (negated ? v === false : v) argv.push(f.flag); } else argv.push(f.flag, String(v));
  }
  return argv;
}

/**
 * Serve stdin: answer `initialize`, then hand every `tools/call` to the fake.
 * @param {{
 *   start?: string,
 *   onToolCall: (m: *, send: (obj: *) => void) => void | "stop",
 *   onEnd?: () => void,
 * }} opts
 *   start: "silent" never answers the handshake, "refuse" answers it with a
 *   JSON-RPC error (worded here, never captured from the CLI: no classifier
 *   may be pinned on it); anything else answers it. onToolCall returns "stop"
 *   when it is ending the process and nothing after this line may be read.
 *   onEnd runs when stdin closes — the CLI's server exits then
 *   (StdioServerTransport), and so does this one.
 */
export function serveStdio({ start, onToolCall, onEnd }) {
  const send = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");
  let buf = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buf += chunk;
    let nl;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
      let m; try { m = JSON.parse(line); } catch { continue; }
      if (m.method === "initialize") {
        if (start === "silent") continue;
        if (start === "refuse") { send({ jsonrpc: "2.0", id: m.id, error: { code: -32602, message: "fake: unsupported protocol version" } }); continue; }
        send({ jsonrpc: "2.0", id: m.id, result: { protocolVersion: m.params?.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "gs-admin", version: "1.0.0" } } });
        continue;
      }
      if (m.method !== "tools/call") continue; // notifications/initialized and anything else: no answer owed
      if (onToolCall(m, send) === "stop") return;
    }
  });
  process.stdin.on("end", () => {
    onEnd?.();
    process.exit(0);
  });
}
