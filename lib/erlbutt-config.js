const fs = require("fs");

/*
 * Where erlbutt remote mode (Model A) gets its settings.
 *
 * Two sources, env first so the dev workflow is unchanged:
 *
 *   1. environment    ERLBUTT_SECRET / ERLBUTT_ADDR / ERLBUTT_SHS /
 *                     ERLBUTT_SOCKET
 *   2. ~/.silkpurse/config, an "erlbutt" block:
 *        "erlbutt": { "secret": "...", "addr": "host:port", "shs": "...",
 *                     "socket": "/path/to/erlbutt.sock" }
 *
 * SOCKET, when set, is erlbutt's local socket ({local_socket, Path} in its
 * ssb.cfg): a Unix socket with no handshake, owner-only by its file
 * permissions.  It replaces ADDR, and the connection skips the secret
 * handshake and box-stream encryption, which buy nothing between two
 * processes on one machine.  The secret is still required: it is who
 * Silkpurse is (the same identity as the node), not how it connects.
 *
 * The config file matters for a PACKAGED app: a .app launched from Finder
 * inherits no shell environment, so an env-only setting means a
 * double-clicked build finds nothing and cannot start.
 *
 * The SECRET is what makes this resolvable -- not the address.
 * ERLBUTT_ADDR on its own returns null here, because an address with no
 * identity is not something we can connect as.
 *
 * Returning null means "not configured", and the caller treats that as
 * fatal: there is no embedded server to fall back to any more, so an
 * unconfigured Silkpurse says what it needs and quits rather than
 * starting into a state that cannot work.
 *
 * This runs BEFORE ssb-config/inject, so it is handed rc's raw sources
 * rather than a finished config -- see setupContext in index.js for why
 * that ordering keeps a useless keypair out of the data directory.
 */
module.exports = function resolveErlbutt(ssbConfig) {
  const fromFile = (ssbConfig && ssbConfig.erlbutt) || {};

  const secret = process.env.ERLBUTT_SECRET || fromFile.secret;
  if (!secret) return null; // local mode

  // A missing secret must be fatal, not silently created: loadOrCreateSync
  // on a typo'd path would mint a NEW identity, and the handshake would
  // then fail against erlbutt for reasons that look nothing like "bad path".
  if (!fs.existsSync(secret)) {
    const e = new Error(`erlbutt secret not found at ${secret}`);
    e.erlbutt = true;
    throw e;
  }

  return {
    secret,
    addr: process.env.ERLBUTT_ADDR || fromFile.addr || "127.0.0.1:8008",
    shs: process.env.ERLBUTT_SHS || fromFile.shs || null,
    socket: process.env.ERLBUTT_SOCKET || fromFile.socket || null,
    source: process.env.ERLBUTT_SECRET ? "env" : "config file",
  };
};
