// UI Controller for FFK Kids Balance Board (Solo vs AI + Pass-and-Play + 4-Device P2P + Open Results)
(function (global) {
  const Engine = global.FFK_ENGINE;
  const BoardData = global.FFK_BOARD_DATA;
  const Questions = global.FFK_QUESTIONS;
  const BoardSvg = global.FFK_BOARD_SVG;
  const Audio = global.FFK_AUDIO;
  const Net = global.FFK_NETWORK;

  const STORAGE_KEY = "ffk_kids_balance_state_v2";

  let appMode = "local"; // "local" | "host" | "client"
  let myPlayerId = null; // Used in "host" (P1) and "client" (P2..P4)
  let gameState = null;  // Authoritative state (local or host)
  let clientPublicState = null;
  let clientPrivateData = null;
  let timerHandle = null;
  let botTimerHandle = null;
  let hostPlayersWaiting = [];
  let activeBorangTab = "1";

  const $ = (id) => document.getElementById(id);

  function fmtTime(sec) {
    const s = Math.max(0, sec | 0);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function showView(viewId) {
    ["lobbyView", "gameView", "resultsView"].forEach(id => {
      $(id).classList.toggle("active", id === viewId);
    });
  }

  function showLobbyError(msg) {
    const el = $("lobbyError");
    if (!msg) { el.classList.add("hidden"); return; }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  // ---- LOBBY SETUP ----
  function renderLocalPlayerInputs() {
    const count = Number($("localCountSelect").value);
    const isSoloAi = $("localPlayTypeSelect").value === "solo_ai";
    const container = $("localPlayersList");
    container.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const tok = BoardData.tokenColors[i];
      const isBot = isSoloAi && i > 0;
      const defaultName = isBot ? `Bot ${tok.name.split(" ")[0]}` : `Player ${i + 1}`;
      const div = document.createElement("div");
      div.className = "player-setup-item";
      div.innerHTML = `
        <label>${isBot ? `🤖 AI Bot ${i}` : `Player ${i + 1} Name`}
          <input type="text" class="local-p-name" value="${defaultName}" maxlength="18" ${isBot ? "readonly" : ""} />
        </label>
        <label>Token
          <select class="local-p-color" ${isBot ? "disabled" : ""}>
            ${BoardData.tokenColors.map(c => `<option value="${c.id}" ${c.id === tok.id ? "selected" : ""}>${c.emoji} ${c.name}</option>`).join("")}
          </select>
        </label>
      `;
      container.appendChild(div);
    }
  }

  document.querySelectorAll("[data-lobby-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-lobby-tab]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.lobbyTab;
      $("tabLocal").classList.toggle("active", target === "local");
      $("tabHost").classList.toggle("active", target === "host");
      $("tabJoin").classList.toggle("active", target === "join");
      $("sharedSettings").classList.toggle("hidden", target === "join");
      showLobbyError("");
    });
  });

  $("localPlayTypeSelect").addEventListener("change", renderLocalPlayerInputs);
  $("localCountSelect").addEventListener("change", renderLocalPlayerInputs);
  renderLocalPlayerInputs();

  // Start 1-Device Local / Solo vs AI Game
  $("startLocalBtn").addEventListener("click", () => {
    appMode = "local";
    myPlayerId = null;
    const isSoloAi = $("localPlayTypeSelect").value === "solo_ai";
    const names = Array.from(document.querySelectorAll(".local-p-name")).map(el => el.value.trim() || "Player");
    const colors = Array.from(document.querySelectorAll(".local-p-color")).map(el => el.value);
    const playersInput = names.map((name, idx) => ({
      id: `P${idx + 1}`,
      name,
      colorId: colors[idx],
      isBot: isSoloAi && idx > 0
    }));

    gameState = Engine.createGameState({
      mode: $("pacingSelect").value,
      playersInput,
      boardData: BoardData,
      questions: Questions
    });
    Engine.beginTurn(gameState);
    startMasterClock();
    showView("gameView");
    renderAll();
    scheduleBotIfNeeded();
  });

  // Host & Play P2P Room (Host plays as Player 1!)
  $("createRoomBtn").addEventListener("click", () => {
    showLobbyError("");
    const code = Net.makeRoomCode();
    const hostName = $("hostNameInput").value.trim() || "Player 1";
    const hostColor = $("hostTokenSelect").value;
    hostPlayersWaiting = [{ id: "P1", name: hostName, colorId: hostColor, isBot: false, isHost: true }];

    Net.startHost(code, {
      onReady: (roomCode) => {
        $("hostRoomSetup").classList.add("hidden");
        $("hostRoomWaiting").classList.remove("hidden");
        $("hostRoomCodeDisplay").textContent = roomCode;
        renderHostWaitingList();
      },
      onJoinRequest: (conn, msg) => {
        if (hostPlayersWaiting.length >= 4 || (gameState && gameState.status === "PLAYING")) {
          conn.send({ type: "JOIN_REJECTED", reason: "Room is full (max 4) or match already started." });
          return;
        }
        const pid = `P${hostPlayersWaiting.length + 1}`;
        const playerObj = {
          id: pid,
          name: msg.name || `Player ${hostPlayersWaiting.length + 1}`,
          colorId: msg.colorId || "aqua",
          isBot: false
        };
        hostPlayersWaiting.push(playerObj);
        Net.registerClientConn(pid, conn);
        conn.send({ type: "JOIN_ACCEPTED", playerId: pid, roomCode: code });
        renderHostWaitingList();
      },
      onPlayerAction: (msg) => {
        handleRemoteAction(msg);
      },
      onError: (err) => showLobbyError(err)
    });
  });

  function renderHostWaitingList() {
    const ul = $("hostConnectedList");
    ul.innerHTML = hostPlayersWaiting.map(p => {
      const tok = BoardData.tokenColors.find(c => c.id === p.colorId) || BoardData.tokenColors[0];
      return `<li>${tok.emoji} ${p.name}${p.isHost ? " (You)" : ""}</li>`;
    }).join("");
    $("startHostGameBtn").textContent = `Start Match (${hostPlayersWaiting.length}/4 Humans)`;
  }

  $("startHostGameBtn").addEventListener("click", () => {
    appMode = "host";
    myPlayerId = "P1";
    const finalPlayers = hostPlayersWaiting.slice();
    if ($("hostFillBotsCheck").checked) {
      const usedColors = new Set(finalPlayers.map(p => p.colorId));
      const availColors = BoardData.tokenColors.filter(c => !usedColors.has(c.id));
      let idx = 0;
      while (finalPlayers.length < 4) {
        const tok = availColors[idx] || BoardData.tokenColors[finalPlayers.length % BoardData.tokenColors.length];
        finalPlayers.push({
          id: `P${finalPlayers.length + 1}`,
          name: `Bot ${tok.name.split(" ")[0]}`,
          colorId: tok.id,
          isBot: true
        });
        idx++;
      }
    }
    if (finalPlayers.length < 2) {
      showLobbyError("Need at least 2 players (wait for a friend or check 'Fill empty slots with AI Bots').");
      return;
    }

    gameState = Engine.createGameState({
      mode: $("pacingSelect").value,
      playersInput: finalPlayers,
      boardData: BoardData,
      questions: Questions
    });
    Engine.beginTurn(gameState);
    startMasterClock();
    Net.broadcastToClients(gameState, Engine);
    showView("gameView");
    renderAll();
    scheduleBotIfNeeded();
  });

  // Join P2P Room (Player Device)
  $("joinRoomBtn").addEventListener("click", () => {
    showLobbyError("");
    const code = $("joinCodeInput").value.trim();
    const name = $("joinNameInput").value.trim() || "Player";
    const colorId = $("joinTokenSelect").value;
    if (!code) { showLobbyError("Please enter a Room Code."); return; }

    Net.joinRoom(code, name, colorId, {
      onJoined: (msg) => {
        appMode = "client";
        myPlayerId = msg.playerId;
        $("joinWaitingStatus").classList.remove("hidden");
      },
      onStateSync: (msg) => {
        clientPublicState = msg.publicState;
        clientPrivateData = msg.privateData;
        if (clientPublicState.status === "FINISHED") {
          showResultsView();
        } else {
          showView("gameView");
          renderAll();
        }
      },
      onError: (err) => showLobbyError(err)
    });
  });

  // ---- AI BOT TURN AUTOMATION ----
  function clearBotTimer() {
    if (botTimerHandle) {
      clearTimeout(botTimerHandle);
      botTimerHandle = null;
    }
  }

  function scheduleBotIfNeeded() {
    clearBotTimer();
    if (appMode === "client" || !gameState || gameState.status !== "PLAYING") return;
    const cur = gameState.players[gameState.currentPlayerIndex];
    if (!cur || !cur.isBot) return;

    botTimerHandle = setTimeout(() => {
      if (!gameState || gameState.status !== "PLAYING") return;
      Engine.executeBotTurn(gameState);
      if (gameState.lastEvent && gameState.lastEvent.type === "error") Audio.playWrong();
      else Audio.playCoin();

      if (appMode === "host") Net.broadcastToClients(gameState, Engine);
      renderAll();

      botTimerHandle = setTimeout(() => {
        if (!gameState || gameState.status !== "PLAYING") return;
        Engine.advanceToNextPlayer(gameState);
        if (appMode === "host") Net.broadcastToClients(gameState, Engine);
        renderAll();
        scheduleBotIfNeeded();
      }, 1100);
    }, 850);
  }

  // ---- MASTER CLOCK (30 min = 10 min per circle) ----
  function startMasterClock() {
    if (timerHandle) clearInterval(timerHandle);
    timerHandle = setInterval(() => {
      if (!gameState || gameState.status !== "PLAYING") return;
      const res = Engine.tickTimer(gameState);
      if (res.circleChanged) {
        clearBotTimer();
        Audio.playFanfare();
      }
      if (appMode === "host") {
        Net.broadcastToClients(gameState, Engine);
      }
      if (gameState.status === "FINISHED") {
        clearInterval(timerHandle);
        clearBotTimer();
        showResultsView();
      } else {
        renderTimersOnly();
        if (res.circleChanged) {
          renderAll();
          scheduleBotIfNeeded();
        }
      }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ savedAt: Date.now(), circle: gameState.currentCircle })); } catch (_) {}
    }, 1000);
  }

  function activePublicState() {
    return appMode === "client" ? clientPublicState : gameState;
  }

  function renderTimersOnly() {
    const pub = activePublicState();
    if (!pub) return;
    $("circleTimerDisplay").textContent = fmtTime(pub.circleTimeLeft);
    $("totalTimerDisplay").textContent = fmtTime(pub.totalTimeLeft);
  }

  function renderAll() {
    const pub = activePublicState();
    if (!pub) return;

    const circleObj = BoardData.circles[pub.currentCircle];
    $("circleBadge").textContent = circleObj.name;
    $("circleBadge").style.background = circleObj.color;
    $("circleBadge").style.color = pub.currentCircle === "tijarah" ? "#0f172a" : "#ffffff";
    $("circleSubtitle").textContent = circleObj.subtitle;
    renderTimersOnly();

    // Hide match-advance buttons for remote P2P clients
    $("nextCircleBtn").classList.toggle("hidden", appMode === "client");
    $("endMatchBtn").classList.toggle("hidden", appMode === "client");

    // Event banner
    const eb = $("eventBanner");
    eb.className = `event-banner ${pub.lastEvent ? pub.lastEvent.type : "info"}`;
    $("eventTitle").textContent = pub.lastEvent ? pub.lastEvent.title : "";
    $("eventMessage").textContent = pub.lastEvent ? pub.lastEvent.message : "";

    // SVG Board
    BoardSvg.renderBoard($("boardSvg"), pub, (circle, tile) => {
      $("eventTitle").textContent = `${circle.name} — ${tile.label}`;
      $("eventMessage").textContent = tile.desc;
    });

    // Turn Card
    const curPlayer = pub.players[pub.currentPlayerIndex];
    $("turnPlayerBadge").textContent = `${curPlayer.isBot ? "🤖 " : ""}${curPlayer.emoji} ${curPlayer.name}'s Turn`;
    const isMyTurn = !curPlayer.isBot && (appMode === "local" || (myPlayerId && myPlayerId === curPlayer.id));

    ["phaseAccounting", "phaseMathSelect", "phaseMathGate", "phaseRescue", "phaseTurnDone", "phaseWaiting"].forEach(id => {
      $(id).classList.add("hidden");
    });

    if (!isMyTurn) {
      $("turnPhaseLabel").textContent = curPlayer.isBot ? "AI BOT TURN" : pub.turnPhase.replace("_", " ");
      $("waitingPlayerName").textContent = curPlayer.isBot ? `🤖 ${curPlayer.name} (AI)` : curPlayer.name;
      $("phaseWaiting").classList.remove("hidden");
    } else {
      $("turnPhaseLabel").textContent = pub.turnPhase.replace("_", " ");
      if (pub.turnPhase === "ACCOUNTING_GATE" && pub.activeQuestion) {
        $("accQuestionText").textContent = pub.activeQuestion.question;
        $("phaseAccounting").classList.remove("hidden");
      } else if (pub.turnPhase === "MATH_SELECT") {
        $("phaseMathSelect").classList.remove("hidden");
      } else if (pub.turnPhase === "MATH_GATE" && pub.activeQuestion) {
        $("mathStepsBadge").textContent = pub.activeQuestion.steps;
        $("mathQuestionText").textContent = pub.activeQuestion.question;
        $("mathAnswerInput").value = "";
        $("phaseMathGate").classList.remove("hidden");
      } else if (pub.turnPhase === "RESCUE_GATE" && pub.activeQuestion) {
        $("rescueQuestionText").textContent = pub.activeQuestion.question;
        $("phaseRescue").classList.remove("hidden");
      } else if (pub.turnPhase === "TURN_DONE") {
        $("turnDoneSummary").textContent = pub.lastEvent ? pub.lastEvent.message : "Turn complete!";
        $("phaseTurnDone").classList.remove("hidden");
      }
    }

    renderPrivatePanel(pub);
  }

  function renderPrivatePanel(pub) {
    let priv = null;
    if (appMode === "client") {
      priv = clientPrivateData;
    } else if (appMode === "host" && gameState) {
      priv = Engine.getPlayerPrivateData(gameState, myPlayerId || "P1");
    } else if (appMode === "local" && gameState) {
      const cur = pub.players[pub.currentPlayerIndex];
      const targetId = cur.isBot ? gameState.players[0].id : cur.id;
      priv = Engine.getPlayerPrivateData(gameState, targetId);
    }

    if (!priv) return;
    $("privateOwnerBadge").textContent = `${priv.emoji} ${priv.name}`;
    $("privCash").textContent = `RM${priv.cash.toLocaleString()}`;
    $("privLoan").textContent = `RM${priv.loan.toLocaleString()}`;
    $("privStars").textContent = `${priv.mataAmal} ⭐`;
    $("privAcc").textContent = `${priv.accountingAccuracy}% / ${priv.mathAccuracy}%`;

    $("privTijarahLetters").textContent = priv.tijarahLetters.length ? priv.tijarahLetters.join(" ") : "None yet";
    $("privJihadLetters").textContent = priv.jihadLetters.length ? priv.jihadLetters.join(" ") : "None yet";

    const bizEl = $("privBusinessCard");
    if (priv.pilihanBistari) {
      bizEl.textContent = `🏢 Pilihan Bistari: ${priv.pilihanBistari.title} (+RM${priv.pilihanBistari.loopIncome}/loop)`;
      bizEl.classList.remove("hidden");
    } else if (priv.cucurAtap) {
      bizEl.textContent = `🏪 Cucur Atap: ${priv.cucurAtap.title} (+RM${priv.cucurAtap.loopIncome}/loop)`;
      bizEl.classList.remove("hidden");
    } else {
      bizEl.classList.add("hidden");
    }

    const b1Rows = priv.borang1.revenue.map((r, i) => `<tr><td>${i + 1}. ${r.label}</td><td>RM${r.amount.toLocaleString()}</td></tr>`).join("");
    $("borang1Content").innerHTML = `
      <table class="borang-table">
        <thead><tr><th>A) Revenue (Cash In)</th><th>RM</th></tr></thead>
        <tbody>${b1Rows || `<tr><td colspan="2">No entries yet</td></tr>`}</tbody>
        <tfoot><tr><th>Total Revenue</th><th>RM${priv.borang1.totalRevenue.toLocaleString()}</th></tr></tfoot>
      </table>
      <p style="margin:6px 0 0;color:#94a3b8;">B) Mata Amal Stars: <strong>${priv.borang1.mataAmalCount}</strong></p>
    `;

    const rev2Rows = priv.borang2.revenue.map((r, i) => `<tr><td>${i + 1}. ${r.label}</td><td>+RM${r.amount.toLocaleString()}</td></tr>`).join("");
    const exp2Rows = priv.borang2.expense.map((e, i) => `<tr><td>${i + 1}. ${e.label}</td><td>-RM${e.amount.toLocaleString()}</td></tr>`).join("");
    $("borang2Content").innerHTML = `
      <table class="borang-table">
        <thead><tr><th>A) Revenue &amp; B) Expenses</th><th>RM</th></tr></thead>
        <tbody>
          ${rev2Rows}
          ${exp2Rows}
          ${!rev2Rows && !exp2Rows ? `<tr><td colspan="2">No entries yet</td></tr>` : ""}
        </tbody>
        <tfoot>
          <tr><th>Net Profit (Revenue - Expense)</th><th>RM${priv.borang2.netProfit.toLocaleString()}</th></tr>
        </tfoot>
      </table>
    `;
  }

  // ---- ACTION DISPATCH (Local vs P2P Client -> Host) ----
  function dispatchAction(actionObj) {
    if (appMode === "client") {
      Net.sendActionToHost(actionObj);
      return;
    }
    if (!gameState) return;
    const pid = actionObj.playerId || gameState.players[gameState.currentPlayerIndex].id;

    if (actionObj.action === "ACC") {
      const res = Engine.submitAccountingAnswer(gameState, pid, actionObj.choice);
      if (res.ok) res.correct ? Audio.playCorrect() : Audio.playWrong();
    } else if (actionObj.action === "DIFF") {
      Engine.selectMathDifficulty(gameState, pid, actionObj.difficulty);
    } else if (actionObj.action === "MATH") {
      const res = Engine.submitMathAnswer(gameState, pid, actionObj.answer);
      if (res.ok) res.correct ? Audio.playCoin() : Audio.playWrong();
    } else if (actionObj.action === "RESCUE") {
      const res = Engine.submitRescueAnswer(gameState, pid, actionObj.choice);
      if (res.ok) res.rescued ? Audio.playCorrect() : Audio.playWrong();
    } else if (actionObj.action === "NEXT_TURN") {
      Engine.advanceToNextPlayer(gameState);
      scheduleBotIfNeeded();
    } else if (actionObj.action === "EXCHANGE_STAR") {
      const res = Engine.exchangeMataAmalForLetter(gameState, pid);
      gameState.lastEvent = { title: "Letter Exchange", message: res.ok ? res.message : res.error, type: res.ok ? "success" : "warning" };
    } else if (actionObj.action === "TAKE_LOAN") {
      const res = Engine.takeRibaFreeLoan(gameState, pid, actionObj.amount);
      gameState.lastEvent = { title: "Qardhul Hasan Loan", message: res.ok ? res.message : res.error, type: res.ok ? "info" : "warning" };
    } else if (actionObj.action === "REPAY_LOAN") {
      const res = Engine.repayLoan(gameState, pid);
      gameState.lastEvent = { title: "Loan Repayment", message: res.ok ? res.message : res.error, type: res.ok ? "success" : "warning" };
    }

    if (appMode === "host") Net.broadcastToClients(gameState, Engine);
    renderAll();
  }

  function handleRemoteAction(msg) {
    if (!gameState || gameState.status !== "PLAYING") return;
    dispatchAction(msg);
  }

  // Turn Buttons
  $("btnRevenue").addEventListener("click", () => dispatchAction({ action: "ACC", choice: "REVENUE", playerId: myPlayerId }));
  $("btnExpense").addEventListener("click", () => dispatchAction({ action: "ACC", choice: "EXPENSE", playerId: myPlayerId }));
  document.querySelectorAll("[data-diff]").forEach(b => {
    b.addEventListener("click", () => dispatchAction({ action: "DIFF", difficulty: b.dataset.diff, playerId: myPlayerId }));
  });
  $("submitMathBtn").addEventListener("click", () => {
    const val = $("mathAnswerInput").value.trim();
    if (val !== "") dispatchAction({ action: "MATH", answer: val, playerId: myPlayerId });
  });
  $("mathAnswerInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("submitMathBtn").click();
  });
  document.querySelectorAll(".num-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.num;
      const inp = $("mathAnswerInput");
      if (k === "C") inp.value = "";
      else if (k === "OK") $("submitMathBtn").click();
      else inp.value += k;
    });
  });

  $("btnRescueRev").addEventListener("click", () => dispatchAction({ action: "RESCUE", choice: "REVENUE", playerId: myPlayerId }));
  $("btnRescueExp").addEventListener("click", () => dispatchAction({ action: "RESCUE", choice: "EXPENSE", playerId: myPlayerId }));
  $("nextTurnBtn").addEventListener("click", () => dispatchAction({ action: "NEXT_TURN", playerId: myPlayerId }));

  // Private Wallet Actions
  $("exchangeStarBtn").addEventListener("click", () => dispatchAction({ action: "EXCHANGE_STAR", playerId: myPlayerId }));
  $("takeLoanBtn").addEventListener("click", () => {
    const amt = global.prompt("Enter Qardhul Hasan (0% interest) loan amount (RM):", "500");
    if (amt) dispatchAction({ action: "TAKE_LOAN", amount: Number(amt), playerId: myPlayerId });
  });
  $("repayLoanBtn").addEventListener("click", () => dispatchAction({ action: "REPAY_LOAN", playerId: myPlayerId }));

  document.querySelectorAll(".borang-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".borang-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      activeBorangTab = tab.dataset.borang;
      $("borang1Content").classList.toggle("hidden", activeBorangTab !== "1");
      $("borang2Content").classList.toggle("hidden", activeBorangTab !== "2");
    });
  });

  // ---- END OF GAME: OPEN WINNER, LEADERBOARD & PERSONAL SUMMARY ----
  function showResultsView(selectedId) {
    showView("resultsView");
    const rows = appMode === "client"
      ? (clientPublicState && clientPublicState.overallResults ? clientPublicState.overallResults : [])
      : (gameState ? Engine.getOverallResults(gameState) : []);

    const top = rows[0];
    $("winnerBanner").textContent = top
      ? `🏆 Winner: ${top.emoji} ${top.name} — Overall Score: RM${top.overallScore.toLocaleString()} | Net Cash: RM${top.netCash.toLocaleString()} | Mata Amal: ${top.mataAmal} ⭐`
      : "No match data.";

    $("leaderboardTableBody").innerHTML = rows.map(r => `
      <tr>
        <td><strong>#${r.rank}</strong></td>
        <td>${r.emoji} ${r.name}</td>
        <td><strong>RM${r.netCash.toLocaleString()}</strong></td>
        <td>RM${r.cash.toLocaleString()} / RM${r.loan.toLocaleString()}</td>
        <td>${r.mataAmal} ⭐</td>
        <td>${r.tijarahLetters.length}/7 &bull; ${r.jihadLetters.length}/11</td>
        <td>${r.accountingAccuracy}% (${r.accCorrect}/${r.accTotal})</td>
        <td>${r.mathAccuracy}% (${r.mathCorrect}/${r.mathTotal})</td>
        <td><strong>RM${r.overallScore.toLocaleString()}</strong></td>
        <td>${r.fullWinMet ? "✅ YES" : "⏱️ Timed"}</td>
      </tr>
    `).join("");

    let priv = null;
    if (appMode === "client") {
      priv = clientPrivateData;
      $("localPlayerSwitcher").classList.add("hidden");
    } else if (gameState) {
      $("localPlayerSwitcher").classList.remove("hidden");
      const sel = $("localResultPlayerSelect");
      if (!sel.options.length) {
        sel.innerHTML = gameState.players.map(p => `<option value="${p.id}">${p.isBot ? "🤖 " : ""}${p.emoji} ${p.name}</option>`).join("");
      }
      const targetId = selectedId || sel.value || (myPlayerId || gameState.players[0].id);
      sel.value = targetId;
      priv = Engine.getPlayerPrivateData(gameState, targetId);
    }

    if (!priv) return;
    $("privResultTitle").textContent = `${priv.emoji} ${priv.name}'s Personal Summary`;
    $("privResultBody").innerHTML = `
      <div class="priv-stat"><small>Net Cash (Cash - Loan)</small><strong>RM${priv.netCash.toLocaleString()}</strong></div>
      <div class="priv-stat"><small>Mata Amal Stars</small><strong>${priv.mataAmal} ⭐</strong></div>
      <div class="priv-stat"><small>Accounting Accuracy</small><strong>${priv.accountingAccuracy}% (${priv.accCorrect}/${priv.accTotal})</strong></div>
      <div class="priv-stat"><small>Math Accuracy</small><strong>${priv.mathAccuracy}% (${priv.mathCorrect}/${priv.mathTotal})</strong></div>
      <div class="priv-stat"><small>T.I.J.A.R.A.H Letters</small><strong>${priv.tijarahLetters.length}/7</strong></div>
      <div class="priv-stat"><small>J.I.H.A.D B.I.S.N.E.S Letters</small><strong>${priv.jihadLetters.length}/11</strong></div>
    `;
  }

  $("localResultPlayerSelect").addEventListener("change", (e) => showResultsView(e.target.value));

  $("printReportBtn").addEventListener("click", () => global.print());
  $("downloadCsvBtn").addEventListener("click", () => {
    const rows = appMode === "client"
      ? (clientPublicState && clientPublicState.overallResults ? clientPublicState.overallResults : [])
      : (gameState ? Engine.getOverallResults(gameState) : []);
    if (!rows.length) return;
    const headers = [
      "Rank", "Player Name", "Net Cash (RM)", "Cash (RM)", "Loan (RM)",
      "Mata Amal Stars", "Tijarah Letters", "Jihad Bisnes Letters",
      "Accounting Accuracy (%)", "Math Accuracy (%)", "Overall Score", "Full Win Met"
    ];
    const lines = [headers.join(",")];
    rows.forEach(r => {
      lines.push([
        r.rank, `"${r.name.replace(/"/g, '""')}"`, r.netCash, r.cash, r.loan,
        r.mataAmal, r.tijarahLetters.length, r.jihadLetters.length,
        r.accountingAccuracy, r.mathAccuracy, r.overallScore, r.fullWinMet ? "YES" : "NO"
      ].join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "FFK_Kids_Balance_Board_Results.csv";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("playAgainBtn").addEventListener("click", () => {
    if (timerHandle) clearInterval(timerHandle);
    clearBotTimer();
    Net.cleanup();
    location.reload();
  });

  // ---- TOP BAR CONTROLS ----
  function openModal(modalId) {
    $("modalBackdrop").classList.remove("hidden");
    ["calcModal", "rulesModal"].forEach(id => {
      $(id).classList.toggle("hidden", id !== modalId);
    });
  }
  function closeModal() {
    $("modalBackdrop").classList.add("hidden");
  }
  document.querySelectorAll("[data-close-modal]").forEach(b => b.addEventListener("click", closeModal));

  $("soundToggleBtn").addEventListener("click", () => {
    const m = Audio.toggleMute();
    $("soundToggleBtn").textContent = m ? "🔇 Muted" : "🔊 Sound";
  });
  $("calcBtn").addEventListener("click", () => openModal("calcModal"));
  $("rulesBtn").addEventListener("click", () => openModal("rulesModal"));
  $("openRulesFromLobby").addEventListener("click", () => openModal("rulesModal"));

  $("nextCircleBtn").addEventListener("click", () => {
    if (!gameState || appMode === "client") return;
    clearBotTimer();
    Engine.transitionToNextCircle(gameState);
    Audio.playFanfare();
    if (appMode === "host") Net.broadcastToClients(gameState, Engine);
    if (gameState.status === "FINISHED") {
      if (timerHandle) clearInterval(timerHandle);
      showResultsView();
    } else {
      renderAll();
      scheduleBotIfNeeded();
    }
  });

  $("endMatchBtn").addEventListener("click", () => {
    if (!gameState || appMode === "client") return;
    clearBotTimer();
    gameState.status = "FINISHED";
    gameState.turnPhase = "FINISHED";
    if (timerHandle) clearInterval(timerHandle);
    if (appMode === "host") Net.broadcastToClients(gameState, Engine);
    showResultsView();
  });

  // Mini Calculator Logic
  let calcExpr = "";
  document.querySelectorAll(".c-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const c = btn.dataset.c;
      if (c === "C") { calcExpr = ""; $("calcDisplay").value = "0"; return; }
      if (c === "=") {
        try {
          if (/^[0-9+\-*/.\s]+$/.test(calcExpr)) {
            const val = Function(`"use strict"; return (${calcExpr})`)();
            calcExpr = String(Math.round(val * 100) / 100);
            $("calcDisplay").value = calcExpr;
          }
        } catch (_) {
          calcExpr = "";
          $("calcDisplay").value = "Error";
        }
        return;
      }
      calcExpr += c;
      $("calcDisplay").value = calcExpr;
    });
  });
})(window);
