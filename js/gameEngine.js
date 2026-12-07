// Core Game Engine for FFK Kids Balance Board (30-min / 10-min-per-circle, Borang 1 & 2, Private vs Organizer Results)
(function (root) {
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function calcPercent(correct, total) {
    if (!total) return 0;
    return Math.round((correct / total) * 100);
  }

  function createPlayer(id, name, tokenObj, peerId = null, isBot = false) {
    return {
      id,
      peerId,
      isBot: Boolean(isBot),
      name: (name || `Player ${id}`).trim().slice(0, 20),
      colorId: tokenObj.id,
      colorHex: tokenObj.hex,
      emoji: tokenObj.emoji,
      tileIndex: 0,
      loopsCompleted: 0,
      skipTurns: 0,
      cash: 100, // Starting pocket money RM100
      loan: 0,
      mataAmal: 0,
      tijarahLetters: [],
      jihadLetters: [],
      cucurAtap: null,
      pilihanBistari: null,
      accCorrect: 0,
      accTotal: 0,
      mathCorrect: 0,
      mathTotal: 0,
      borang1: {
        revenue: [], // { label, amount, circle }
        mataAmalCount: 0
      },
      borang2: {
        revenue: [],
        expense: [],
        mataAmalCount: 0
      }
    };
  }

  function createGameState(options) {
    const {
      mode = "full", // "full" (600s/circle = 30m) | "demo" (120s/circle = 6m)
      playersInput = [],
      boardData,
      questions
    } = options;

    const circleDuration = mode === "demo" ? 120 : 600;
    const tokenColors = boardData.tokenColors;
    const players = playersInput.map((p, idx) => {
      const tok = tokenColors.find(t => t.id === p.colorId) || tokenColors[idx % tokenColors.length];
      return createPlayer(p.id || `P${idx + 1}`, p.name || `Player ${idx + 1}`, tok, p.peerId || null, p.isBot);
    });

    return {
      mode,
      circleDuration,
      status: "PLAYING", // PLAYING | FINISHED
      currentCircle: "hasobah",
      circleTimeLeft: circleDuration,
      totalTimeLeft: circleDuration * 3,
      currentPlayerIndex: 0,
      turnPhase: "ACCOUNTING_GATE", // ACCOUNTING_GATE | MATH_SELECT | MATH_GATE | RESCUE_GATE | TURN_DONE
      activeQuestion: null,
      lastEvent: {
        title: "Welcome to Circle 1: Laluan Hasobah!",
        message: "Answer an Accounting question, then solve Basic Math to move!",
        type: "info"
      },
      players,
      queues: {
        acc_hasobah: shuffle(questions.accounting.filter(q => q.stage === "hasobah")),
        acc_tijarah: shuffle(questions.accounting.filter(q => q.stage === "tijarah")),
        acc_jihad_bisnes: shuffle(questions.accounting.filter(q => q.stage === "jihad_bisnes")),
        math_easy: shuffle(questions.math.filter(q => q.difficulty === "easy")),
        math_medium: shuffle(questions.math.filter(q => q.difficulty === "medium")),
        math_hard: shuffle(questions.math.filter(q => q.difficulty === "hard"))
      },
      questionsRef: questions,
      boardRef: boardData
    };
  }

  function drawAccountingQuestion(state) {
    const key = `acc_${state.currentCircle}`;
    if (!state.queues[key] || state.queues[key].length === 0) {
      state.queues[key] = shuffle(state.questionsRef.accounting.filter(q => q.stage === state.currentCircle));
    }
    return state.queues[key].pop();
  }

  function drawMathQuestion(state, difficulty) {
    const key = `math_${difficulty}`;
    if (!state.queues[key] || state.queues[key].length === 0) {
      state.queues[key] = shuffle(state.questionsRef.math.filter(q => q.difficulty === difficulty));
    }
    return state.queues[key].pop();
  }

  function recordRevenue(player, circleId, label, amount) {
    player.cash += amount;
    if (circleId === "jihad_bisnes") {
      player.borang2.revenue.push({ label, amount });
    } else {
      player.borang1.revenue.push({ label, amount, circle: circleId });
    }
  }

  function recordExpense(player, circleId, label, amount) {
    // Auto riba-free loan if cash drops below 0
    if (player.cash < amount) {
      const needed = amount - player.cash;
      player.loan += needed;
      player.cash += needed;
    }
    player.cash -= amount;
    if (circleId === "jihad_bisnes") {
      player.borang2.expense.push({ label, amount });
    } else {
      // Log in borang2 expense or track under borang1 notes
      player.borang2.expense.push({ label: `[${circleId}] ${label}`, amount });
    }
  }

  function addMataAmal(player, stars) {
    player.mataAmal += stars;
    player.borang1.mataAmalCount = player.mataAmal;
    player.borang2.mataAmalCount = player.mataAmal;
  }

  function collectMissingLetter(player, circleId, boardData) {
    if (circleId === "tijarah") {
      const target = boardData.circles.tijarah.targetLetters;
      const missing = findNextMissingLetter(player.tijarahLetters, target);
      if (missing) {
        player.tijarahLetters.push(missing);
        return `Collected letter "${missing}" for T.I.J.A.R.A.H!`;
      }
      player.cash += 500;
      player.borang1.revenue.push({ label: "Extra Tijarah Letter Bonus", amount: 500, circle: "tijarah" });
      return "T.I.J.A.R.A.H is complete! Received RM500 letter bonus.";
    }
    if (circleId === "jihad_bisnes") {
      const target = boardData.circles.jihad_bisnes.targetLetters;
      const missing = findNextMissingLetter(player.jihadLetters, target);
      if (missing) {
        player.jihadLetters.push(missing);
        return `Collected letter "${missing}" for J.I.H.A.D B.I.S.N.E.S!`;
      }
      player.cash += 1000;
      player.borang2.revenue.push({ label: "Extra Jihad Bisnes Letter Bonus", amount: 1000 });
      return "J.I.H.A.D B.I.S.N.E.S is complete! Received RM1,000 letter bonus.";
    }
    return "";
  }

  function findNextMissingLetter(owned, targetArr) {
    const counts = {};
    owned.forEach(l => { counts[l] = (counts[l] || 0) + 1; });
    for (const ch of targetArr) {
      if (counts[ch] && counts[ch] > 0) {
        counts[ch]--;
      } else {
        return ch;
      }
    }
    return null;
  }

  function beginTurn(state) {
    if (state.status !== "PLAYING") return;
    const player = state.players[state.currentPlayerIndex];
    if (player.skipTurns > 0) {
      player.skipTurns -= 1;
      state.lastEvent = {
        title: `${player.name} Skips This Turn`,
        message: "Penalty turn skipped. Moving to the next player.",
        type: "warning"
      };
      advanceToNextPlayer(state);
      return;
    }

    // Auto-assign business card if entering Tijarah or Jihad Bisnes for first time
    if (state.currentCircle === "tijarah" && !player.cucurAtap) {
      const cards = state.boardRef.cards.cucurAtap;
      player.cucurAtap = cards[Math.floor(Math.random() * cards.length)];
    }
    if (state.currentCircle === "jihad_bisnes" && !player.pilihanBistari) {
      const cards = state.boardRef.cards.pilihanBistari;
      const chosen = cards[Math.floor(Math.random() * cards.length)];
      player.pilihanBistari = chosen;
      recordExpense(player, "jihad_bisnes", `10% Buy-In: ${chosen.title}`, chosen.buyIn);
    }

    state.turnPhase = "ACCOUNTING_GATE";
    state.activeQuestion = drawAccountingQuestion(state);
  }

  function submitAccountingAnswer(state, playerId, choice) {
    const player = state.players[state.currentPlayerIndex];
    if (!player || player.id !== playerId || state.turnPhase !== "ACCOUNTING_GATE") {
      return { ok: false, error: "Not your accounting turn." };
    }
    const q = state.activeQuestion;
    const isCorrect = String(choice).toUpperCase() === q.answer;
    player.accTotal += 1;
    if (isCorrect) {
      player.accCorrect += 1;
      state.turnPhase = "MATH_SELECT";
      state.activeQuestion = null;
      state.lastEvent = {
        title: "Correct Accounting Answer!",
        message: `${q.feedback} Now choose a Math difficulty to move!`,
        type: "success"
      };
      return { ok: true, correct: true, feedback: q.feedback };
    } else {
      state.turnPhase = "TURN_DONE";
      state.activeQuestion = null;
      state.lastEvent = {
        title: "Incorrect Accounting Answer",
        message: `${q.feedback} Turn ends.`,
        type: "error"
      };
      return { ok: true, correct: false, feedback: q.feedback };
    }
  }

  function selectMathDifficulty(state, playerId, difficulty) {
    const player = state.players[state.currentPlayerIndex];
    if (!player || player.id !== playerId || state.turnPhase !== "MATH_SELECT") {
      return { ok: false, error: "Cannot select math difficulty right now." };
    }
    if (!["easy", "medium", "hard"].includes(difficulty)) {
      return { ok: false, error: "Invalid difficulty." };
    }
    state.turnPhase = "MATH_GATE";
    state.activeQuestion = drawMathQuestion(state, difficulty);
    return { ok: true, question: state.activeQuestion };
  }

  function submitMathAnswer(state, playerId, numericAnswer) {
    const player = state.players[state.currentPlayerIndex];
    if (!player || player.id !== playerId || state.turnPhase !== "MATH_GATE") {
      return { ok: false, error: "Not your math turn." };
    }
    const q = state.activeQuestion;
    const parsed = Number(numericAnswer);
    const isCorrect = !Number.isNaN(parsed) && parsed === q.answer;
    player.mathTotal += 1;

    if (!isCorrect) {
      state.turnPhase = "TURN_DONE";
      state.activeQuestion = null;
      state.lastEvent = {
        title: "Incorrect Math Answer",
        message: `Answer was ${q.answer}. ${q.feedback} Turn ends.`,
        type: "error"
      };
      return { ok: true, correct: false, feedback: q.feedback, expected: q.answer };
    }

    player.mathCorrect += 1;
    const steps = q.steps;
    const circle = state.boardRef.circles[state.currentCircle];
    const totalTiles = circle.tiles.length;
    const oldIdx = player.tileIndex;
    const rawNew = oldIdx + steps;
    const passedStart = rawNew >= totalTiles;
    player.tileIndex = rawNew % totalTiles;

    let loopMsg = "";
    if (passedStart) {
      player.loopsCompleted += 1;
      if (state.currentCircle === "hasobah") {
        recordRevenue(player, "hasobah", "Hasobah Loop Completion Bonus", 50);
        loopMsg = "Completed a Hasobah loop (+RM50)! ";
      } else if (state.currentCircle === "tijarah" && player.cucurAtap) {
        recordRevenue(player, "tijarah", `Cucur Atap: ${player.cucurAtap.title}`, player.cucurAtap.loopIncome);
        loopMsg = `Completed Tijarah loop (+RM${player.cucurAtap.loopIncome.toLocaleString()})! `;
      } else if (state.currentCircle === "jihad_bisnes" && player.pilihanBistari) {
        recordRevenue(player, "jihad_bisnes", `Pilihan Bistari: ${player.pilihanBistari.title}`, player.pilihanBistari.loopIncome);
        loopMsg = `Completed Jihad Bisnes loop (+RM${player.pilihanBistari.loopIncome.toLocaleString()})! `;
      }
    }

    const landedTile = circle.tiles[player.tileIndex];
    const tileOutcome = resolveTile(state, player, landedTile);
    state.lastEvent = {
      title: `${player.name} moved ${steps} spaces -> ${landedTile.label}`,
      message: `${loopMsg}${tileOutcome.message}`,
      type: tileOutcome.type || "info"
    };

    if (tileOutcome.needsRescue) {
      state.turnPhase = "RESCUE_GATE";
      state.activeQuestion = drawAccountingQuestion(state);
    } else {
      state.turnPhase = "TURN_DONE";
      state.activeQuestion = null;
    }

    return { ok: true, correct: true, steps, landedTile, loopMsg, tileOutcome, feedback: q.feedback };
  }

  function resolveTile(state, player, tile) {
    const cid = state.currentCircle;
    if (tile.type === "start") {
      return { message: tile.desc, type: "info" };
    }
    if (tile.type === "revenue") {
      recordRevenue(player, cid, tile.label, tile.amount);
      return { message: `${tile.desc} (+RM${tile.amount.toLocaleString()})`, type: "success" };
    }
    if (tile.type === "expense") {
      recordExpense(player, cid, tile.label, tile.amount);
      return { message: `${tile.desc} (-RM${tile.amount.toLocaleString()})`, type: "warning" };
    }
    if (tile.type === "mata_amal") {
      addMataAmal(player, tile.stars || 2);
      return { message: `${tile.desc} (+${tile.stars || 2} Mata Amal)`, type: "success" };
    }
    if (tile.type === "charity") {
      recordExpense(player, cid, tile.label, tile.amount);
      addMataAmal(player, tile.stars || 2);
      return { message: `${tile.desc}`, type: "success" };
    }
    if (tile.type === "letter") {
      const msg = collectMissingLetter(player, cid, state.boardRef);
      return { message: msg, type: "success" };
    }
    if (tile.type === "card_pelaburan" || tile.type === "card_pendapatan" || tile.type === "card_fitrah") {
      const deckName = tile.type === "card_pelaburan" ? "pelaburan" : tile.type === "card_pendapatan" ? "pendapatan" : "fitrah";
      const deck = state.boardRef.cards[deckName];
      const card = deck[Math.floor(Math.random() * deck.length)];
      if (card.type === "revenue") {
        recordRevenue(player, cid, card.title, card.amount);
        return { message: `Card [${card.title}]: ${card.desc}`, type: "success" };
      } else {
        recordExpense(player, cid, card.title, card.amount);
        return { message: `Card [${card.title}]: ${card.desc}`, type: "warning" };
      }
    }
    if (tile.type === "skip_or_rescue") {
      return { message: "Answer this Rescue Question correctly to avoid losing your next turn!", type: "warning", needsRescue: true };
    }
    return { message: tile.desc || "", type: "info" };
  }

  function submitRescueAnswer(state, playerId, choice) {
    const player = state.players[state.currentPlayerIndex];
    if (!player || player.id !== playerId || state.turnPhase !== "RESCUE_GATE") {
      return { ok: false, error: "Not in rescue gate." };
    }
    const q = state.activeQuestion;
    const isCorrect = String(choice).toUpperCase() === q.answer;
    player.accTotal += 1;
    if (isCorrect) {
      player.accCorrect += 1;
      state.lastEvent = {
        title: "Rescued!",
        message: `Correct! ${q.feedback} You keep your next turn.`,
        type: "success"
      };
    } else {
      player.skipTurns += 1;
      state.lastEvent = {
        title: "Rescue Failed — Skip 1 Turn",
        message: `${q.feedback} You will skip 1 turn.`,
        type: "error"
      };
    }
    state.turnPhase = "TURN_DONE";
    state.activeQuestion = null;
    return { ok: true, rescued: isCorrect, feedback: q.feedback };
  }

  function advanceToNextPlayer(state) {
    if (state.status !== "PLAYING") return;
    state.currentPlayerIndex = (state.currentPlayerIndex + 1) % state.players.length;
    beginTurn(state);
  }

  function transitionToNextCircle(state) {
    const order = state.boardRef.circleOrder;
    const idx = order.indexOf(state.currentCircle);
    if (idx + 1 < order.length) {
      state.currentCircle = order[idx + 1];
      state.circleTimeLeft = state.circleDuration;
      state.totalTimeLeft = state.circleDuration * (order.length - (idx + 1));
      state.players.forEach(p => {
        p.tileIndex = 0;
        p.skipTurns = 0;
      });
      const circleObj = state.boardRef.circles[state.currentCircle];
      state.lastEvent = {
        title: `Advancing to ${circleObj.name}!`,
        message: `${circleObj.subtitle}. All players start at tile 0 with their saved wealth!`,
        type: "info"
      };
      beginTurn(state);
      return { finished: false, nextCircle: state.currentCircle };
    } else {
      state.status = "FINISHED";
      state.circleTimeLeft = 0;
      state.totalTimeLeft = 0;
      state.turnPhase = "FINISHED";
      state.activeQuestion = null;
      state.lastEvent = {
        title: "30 Minutes Complete — Match Finished!",
        message: "Match complete! Everyone can now view the Winner, Leaderboard, and Personal Summary.",
        type: "success"
      };
      return { finished: true };
    }
  }

  function tickTimer(state) {
    if (state.status !== "PLAYING") return { changed: false };
    state.circleTimeLeft = Math.max(0, state.circleTimeLeft - 1);
    state.totalTimeLeft = Math.max(0, state.totalTimeLeft - 1);
    if (state.circleTimeLeft <= 0) {
      return Object.assign({ changed: true, circleChanged: true }, transitionToNextCircle(state));
    }
    return { changed: true, circleChanged: false };
  }

  function exchangeMataAmalForLetter(state, playerId) {
    const player = state.players.find(p => p.id === playerId);
    if (!player) return { ok: false, error: "Player not found." };
    if (player.mataAmal < 2) return { ok: false, error: "Need at least 2 Mata Amal stars." };
    if (state.currentCircle === "hasobah") return { ok: false, error: "Letter exchange unlocks in Circle 2 (Tijarah) & Circle 3 (Jihad Bisnes)." };
    player.mataAmal -= 2;
    player.borang1.mataAmalCount = player.mataAmal;
    player.borang2.mataAmalCount = player.mataAmal;
    const msg = collectMissingLetter(player, state.currentCircle, state.boardRef);
    return { ok: true, message: `Exchanged 2 Mata Amal! ${msg}` };
  }

  function takeRibaFreeLoan(state, playerId, amount) {
    const player = state.players.find(p => p.id === playerId);
    if (!player) return { ok: false, error: "Player not found." };
    const maxAllowed = state.boardRef.loanRules.maxByCircle[state.currentCircle] || 2000;
    const amt = Number(amount);
    if (!amt || amt <= 0) return { ok: false, error: "Enter a positive loan amount." };
    if (player.loan + amt > maxAllowed) {
      return { ok: false, error: `Max riba-free loan in this circle is RM${maxAllowed.toLocaleString()}.` };
    }
    player.loan += amt;
    player.cash += amt;
    return { ok: true, message: `Received RM${amt.toLocaleString()} Qardhul Hasan (0% interest) loan.` };
  }

  function repayLoan(state, playerId) {
    const player = state.players.find(p => p.id === playerId);
    if (!player) return { ok: false, error: "Player not found." };
    if (player.loan <= 0) return { ok: false, error: "You have no active loan." };
    const pay = Math.min(player.cash, player.loan);
    if (pay <= 0) return { ok: false, error: "Not enough cash to repay." };
    player.cash -= pay;
    player.loan -= pay;
    return { ok: true, message: `Repaid RM${pay.toLocaleString()} toward your riba-free loan.` };
  }

  // Executes a complete AI Bot turn when current player is an AI opponent
  function executeBotTurn(state) {
    if (state.status !== "PLAYING") return { ok: false };
    const bot = state.players[state.currentPlayerIndex];
    if (!bot || !bot.isBot) return { ok: false };

    if (state.turnPhase === "ACCOUNTING_GATE" && state.activeQuestion) {
      const correctAns = state.activeQuestion.answer;
      const botPick = Math.random() < 0.80 ? correctAns : (correctAns === "REVENUE" ? "EXPENSE" : "REVENUE");
      const accRes = submitAccountingAnswer(state, bot.id, botPick);
      if (!accRes.correct) {
        state.lastEvent = {
          title: `🤖 ${bot.name} Missed Accounting`,
          message: `${bot.name} answered ${botPick}. ${accRes.feedback}`,
          type: "error"
        };
        return { ok: true, step: "TURN_DONE" };
      }
    }

    if (state.turnPhase === "MATH_SELECT") {
      const r = Math.random();
      const diff = r < 0.45 ? "easy" : r < 0.82 ? "medium" : "hard";
      selectMathDifficulty(state, bot.id, diff);
    }

    if (state.turnPhase === "MATH_GATE" && state.activeQuestion) {
      const ans = state.activeQuestion.answer;
      const botAns = Math.random() < 0.80 ? ans : ans + 3;
      submitMathAnswer(state, bot.id, botAns);
    }

    if (state.turnPhase === "RESCUE_GATE" && state.activeQuestion) {
      const correctAns = state.activeQuestion.answer;
      const botPick = Math.random() < 0.75 ? correctAns : (correctAns === "REVENUE" ? "EXPENSE" : "REVENUE");
      submitRescueAnswer(state, bot.id, botPick);
    }

    return { ok: true, step: state.turnPhase };
  }

  // Public board state for P2P broadcast (includes full overall results once FINISHED)
  function getSanitizedPublicState(state) {
    return {
      status: state.status,
      mode: state.mode,
      currentCircle: state.currentCircle,
      circleTimeLeft: state.circleTimeLeft,
      totalTimeLeft: state.totalTimeLeft,
      currentPlayerIndex: state.currentPlayerIndex,
      turnPhase: state.turnPhase,
      activeQuestion: state.activeQuestion,
      lastEvent: state.lastEvent,
      players: state.players.map(p => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        colorId: p.colorId,
        colorHex: p.colorHex,
        emoji: p.emoji,
        tileIndex: p.tileIndex,
        skipTurns: p.skipTurns
      })),
      overallResults: state.status === "FINISHED" ? getOrganizerOverallResults(state) : null
    };
  }

  // Strictly private single-player data (players see ONLY their own results)
  function getPlayerPrivateData(state, playerId) {
    const p = state.players.find(pl => pl.id === playerId);
    if (!p) return null;
    const totalRev1 = p.borang1.revenue.reduce((s, r) => s + r.amount, 0);
    const totalRev2 = p.borang2.revenue.reduce((s, r) => s + r.amount, 0);
    const totalExp2 = p.borang2.expense.reduce((s, e) => s + e.amount, 0);
    return {
      id: p.id,
      name: p.name,
      colorHex: p.colorHex,
      emoji: p.emoji,
      cash: p.cash,
      loan: p.loan,
      netCash: p.cash - p.loan,
      mataAmal: p.mataAmal,
      tijarahLetters: p.tijarahLetters,
      jihadLetters: p.jihadLetters,
      cucurAtap: p.cucurAtap,
      pilihanBistari: p.pilihanBistari,
      accCorrect: p.accCorrect,
      accTotal: p.accTotal,
      accountingAccuracy: calcPercent(p.accCorrect, p.accTotal),
      mathCorrect: p.mathCorrect,
      mathTotal: p.mathTotal,
      mathAccuracy: calcPercent(p.mathCorrect, p.mathTotal),
      borang1: {
        revenue: p.borang1.revenue,
        totalRevenue: totalRev1,
        mataAmalCount: p.mataAmal
      },
      borang2: {
        revenue: p.borang2.revenue,
        expense: p.borang2.expense,
        totalRevenue: totalRev2,
        totalExpense: totalExp2,
        netProfit: totalRev2 - totalExp2,
        mataAmalCount: p.mataAmal
      }
    };
  }

  // Organizer / Admin ONLY: Full leaderboard & assessment scoring
  function getOrganizerOverallResults(state) {
    const board = state.boardRef;
    const rows = state.players.map(p => {
      const priv = getPlayerPrivateData(state, p.id);
      const letterBonus = (p.tijarahLetters.length * 500) + (p.jihadLetters.length * 1000);
      const hasAllJihad = findNextMissingLetter(p.jihadLetters, board.circles.jihad_bisnes.targetLetters) === null;
      const fullWinMet = priv.netCash >= 50000 && p.mataAmal >= 5 && hasAllJihad;
      const overallScore = priv.netCash + letterBonus + (p.mataAmal * 1000);
      return Object.assign({}, priv, {
        letterBonus,
        hasAllJihad,
        fullWinMet,
        overallScore
      });
    });

    rows.sort((a, b) => {
      if (a.fullWinMet !== b.fullWinMet) return a.fullWinMet ? -1 : 1;
      return b.overallScore - a.overallScore;
    });

    return rows.map((r, idx) => Object.assign(r, { rank: idx + 1 }));
  }

  function exportOrganizerCsv(state) {
    const rows = getOrganizerOverallResults(state);
    const headers = [
      "Rank", "Player Name", "Net Cash (RM)", "Cash (RM)", "Loan (RM)",
      "Mata Amal Stars", "Tijarah Letters", "Jihad Bisnes Letters",
      "Accounting Accuracy (%)", "Math Accuracy (%)", "Overall Score", "Full Win Met"
    ];
    const lines = [headers.join(",")];
    rows.forEach(r => {
      lines.push([
        r.rank,
        `"${r.name.replace(/"/g, '""')}"`,
        r.netCash,
        r.cash,
        r.loan,
        r.mataAmal,
        r.tijarahLetters.length,
        r.jihadLetters.length,
        r.accountingAccuracy,
        r.mathAccuracy,
        r.overallScore,
        r.fullWinMet ? "YES" : "NO"
      ].join(","));
    });
    return lines.join("\n");
  }

  const api = {
    createGameState,
    beginTurn,
    executeBotTurn,
    submitAccountingAnswer,
    selectMathDifficulty,
    submitMathAnswer,
    submitRescueAnswer,
    advanceToNextPlayer,
    transitionToNextCircle,
    tickTimer,
    exchangeMataAmalForLetter,
    takeRibaFreeLoan,
    repayLoan,
    getSanitizedPublicState,
    getPlayerPrivateData,
    getOverallResults: getOrganizerOverallResults,
    getOrganizerOverallResults,
    exportResultsCsv: exportOrganizerCsv,
    exportOrganizerCsv
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.FFK_ENGINE = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
