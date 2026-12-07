// $0 Peer-to-Peer WebRTC Networking (PeerJS) with strict Host-authoritative state & Private Result isolation
(function (global) {
  let peer = null;
  let hostConn = null;
  const clientConns = new Map(); // playerId -> DataConnection

  function makeRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function isPeerAvailable() {
    return typeof global.Peer === "function";
  }

  function startHost(roomCode, callbacks) {
    if (!isPeerAvailable()) {
      callbacks.onError("PeerJS library could not load (offline or blocked). Please use 1-Device Local Mode.");
      return null;
    }
    const peerId = `ffk-bb-${roomCode.toUpperCase()}`;
    peer = new global.Peer(peerId);

    peer.on("open", () => {
      callbacks.onReady(roomCode.toUpperCase());
    });

    peer.on("connection", (conn) => {
      conn.on("data", (msg) => {
        if (msg && msg.type === "JOIN_REQUEST") {
          callbacks.onJoinRequest(conn, msg);
        } else if (msg && msg.type === "PLAYER_ACTION") {
          callbacks.onPlayerAction(msg);
        }
      });
      conn.on("close", () => {
        for (const [pid, c] of clientConns.entries()) {
          if (c === conn) clientConns.delete(pid);
        }
      });
    });

    peer.on("error", (err) => {
      callbacks.onError(err && err.message ? err.message : "P2P Host connection error.");
    });

    return peer;
  }

  function registerClientConn(playerId, conn) {
    clientConns.set(playerId, conn);
  }

  function broadcastToClients(state, engine) {
    const publicState = engine.getSanitizedPublicState(state);
    for (const [playerId, conn] of clientConns.entries()) {
      if (conn && conn.open) {
        const privateData = engine.getPlayerPrivateData(state, playerId);
        conn.send({
          type: "STATE_SYNC",
          publicState,
          privateData // Strictly ONLY this player's own data!
        });
      }
    }
  }

  function joinRoom(roomCode, playerName, colorId, callbacks) {
    if (!isPeerAvailable()) {
      callbacks.onError("PeerJS library could not load (offline or blocked). Please use 1-Device Local Mode.");
      return null;
    }
    const hostPeerId = `ffk-bb-${roomCode.trim().toUpperCase()}`;
    peer = new global.Peer();

    peer.on("open", () => {
      hostConn = peer.connect(hostPeerId, { reliable: true });
      hostConn.on("open", () => {
        hostConn.send({ type: "JOIN_REQUEST", name: playerName, colorId });
      });
      hostConn.on("data", (msg) => {
        if (!msg) return;
        if (msg.type === "JOIN_ACCEPTED") callbacks.onJoined(msg);
        if (msg.type === "JOIN_REJECTED") callbacks.onError(msg.reason || "Room rejected join.");
        if (msg.type === "STATE_SYNC") callbacks.onStateSync(msg);
      });
      hostConn.on("error", (err) => {
        callbacks.onError(err && err.message ? err.message : "Failed to connect to Host.");
      });
    });

    peer.on("error", (err) => {
      callbacks.onError(err && err.message ? err.message : "P2P Client connection error.");
    });

    return peer;
  }

  function sendActionToHost(actionObj) {
    if (hostConn && hostConn.open) {
      hostConn.send(Object.assign({ type: "PLAYER_ACTION" }, actionObj));
    }
  }

  function cleanup() {
    clientConns.clear();
    if (hostConn) {
      try { hostConn.close(); } catch (_) {}
      hostConn = null;
    }
    if (peer) {
      try { peer.destroy(); } catch (_) {}
      peer = null;
    }
  }

  global.FFK_NETWORK = {
    makeRoomCode,
    isPeerAvailable,
    startHost,
    registerClientConn,
    broadcastToClients,
    joinRoom,
    sendActionToHost,
    cleanup
  };
})(window);
