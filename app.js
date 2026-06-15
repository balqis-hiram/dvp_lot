const sampleNames = [
  "佐藤 葵",
  "鈴木 蓮",
  "高橋 美咲",
  "田中 悠真",
  "伊藤 陽菜",
  "渡辺 湊",
  "山本 結衣",
  "中村 大和",
  "小林 凛",
  "加藤 颯"
];

const samplePrizes = [
  "ギフトカード",
  "ワイヤレスイヤホン",
  "コーヒーセット",
  "お菓子詰め合わせ",
  "タンブラー"
];

const colors = [
  "#247f74",
  "#d6533f",
  "#c9942f",
  "#6653a6",
  "#3187b7",
  "#c65f31",
  "#6f8f37",
  "#b44f82",
  "#4f6da8",
  "#8b6b2f"
];

const state = {
  mode: "probability",
  probability: 30,
  rotation: 0,
  history: [],
  previousWinnerNames: new Set(),
  lastWinnerIds: new Set(),
  lastProbabilityCount: null,
  spinning: false
};

const elements = {
  namesInput: document.querySelector("#namesInput"),
  prizesInput: document.querySelector("#prizesInput"),
  participantCount: document.querySelector("#participantCount"),
  prizeCount: document.querySelector("#prizeCount"),
  historyCount: document.querySelector("#historyCount"),
  duplicateBadge: document.querySelector("#duplicateBadge"),
  participantList: document.querySelector("#participantList"),
  shuffleButton: document.querySelector("#shuffleButton"),
  sampleButton: document.querySelector("#sampleButton"),
  clearButton: document.querySelector("#clearButton"),
  clearHistoryButton: document.querySelector("#clearHistoryButton"),
  modeTabs: Array.from(document.querySelectorAll(".mode-tab")),
  probabilitySettings: document.querySelector("#probabilitySettings"),
  singleSettings: document.querySelector("#singleSettings"),
  probabilityRange: document.querySelector("#probabilityRange"),
  probabilityNumber: document.querySelector("#probabilityNumber"),
  probabilityOutput: document.querySelector("#probabilityOutput"),
  expectedCount: document.querySelector("#expectedCount"),
  actualCount: document.querySelector("#actualCount"),
  excludePrevious: document.querySelector("#excludePrevious"),
  wheel: document.querySelector("#wheel"),
  wheelLabel: document.querySelector("#wheelLabel"),
  drawButton: document.querySelector("#drawButton"),
  stageStatus: document.querySelector("#stageStatus"),
  resultEmpty: document.querySelector("#resultEmpty"),
  resultContent: document.querySelector("#resultContent"),
  resultSummary: document.querySelector("#resultSummary"),
  winnerList: document.querySelector("#winnerList"),
  resultMode: document.querySelector("#resultMode"),
  historyList: document.querySelector("#historyList"),
  historyEmpty: document.querySelector("#historyEmpty"),
  stagePanel: document.querySelector(".stage-panel"),
  winnerModal: document.querySelector("#winnerModal"),
  modalBackdrop: document.querySelector("#modalBackdrop"),
  modalTitle: document.querySelector("#modalTitle"),
  modalSummary: document.querySelector("#modalSummary"),
  modalWinnerList: document.querySelector("#modalWinnerList"),
  modalCloseButton: document.querySelector("#modalCloseButton"),
  modalDrawAgainButton: document.querySelector("#modalDrawAgainButton"),
  crackerLayer: document.querySelector("#crackerLayer")
};

function parseParticipants() {
  return elements.namesInput.value
    .split(/\n|,|、|;/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name, index) => ({
      id: `${index}-${name}`,
      name,
      originalIndex: index
    }));
}

function parsePrizes() {
  return elements.prizesInput.value
    .split(/\n|,|、|;/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name, index) => ({
      id: `${index}-${name}`,
      name
    }));
}

function getDuplicateNames(participants) {
  const counts = new Map();
  participants.forEach(({ name }) => counts.set(name, (counts.get(name) || 0) + 1));
  return new Set([...counts].filter(([, count]) => count > 1).map(([name]) => name));
}

function clampProbability(value) {
  const number = Number(value);
  if (Number.isNaN(number)) return 0;
  return Math.max(0, Math.min(100, Math.round(number)));
}

function formatNames(winners) {
  if (!winners.length) return "当選なし";
  return winners.map((winner) => formatWinnerPrize(winner)).join("、");
}

function formatWinnerPrize(winner) {
  return `${winner.name}（${winner.prize || "景品未設定"}）`;
}

function uniqueWinnerNames(winners) {
  return [...new Set(winners.map((winner) => winner.name))];
}

function shuffleArray(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

function assignPrizes(winners) {
  const shuffledPrizes = shuffleArray(parsePrizes());
  return winners.map((winner, index) => ({
    ...winner,
    prize: shuffledPrizes[index]?.name || "景品未設定"
  }));
}

function renderPrizeCount() {
  elements.prizeCount.textContent = `${parsePrizes().length}点`;
}

function buildWheelBackground(count) {
  const total = Math.max(count, 1);
  const segment = 360 / total;
  const stops = Array.from({ length: total }, (_, index) => {
    const start = index * segment;
    const end = (index + 1) * segment;
    const color = colors[index % colors.length];
    return `${color} ${start}deg ${end}deg`;
  });
  return `conic-gradient(from -90deg, ${stops.join(", ")})`;
}

function renderParticipants() {
  const participants = parseParticipants();
  const duplicateNames = getDuplicateNames(participants);

  elements.participantCount.textContent = `${participants.length}名`;
  elements.duplicateBadge.hidden = duplicateNames.size === 0;
  elements.participantList.innerHTML = "";

  participants.slice(0, 80).forEach((participant) => {
    const chip = document.createElement("span");
    chip.className = "participant-chip";
    if (state.lastWinnerIds.has(participant.id)) chip.classList.add("is-winner");
    chip.textContent = participant.name;
    elements.participantList.append(chip);
  });

  if (participants.length > 80) {
    const extra = document.createElement("span");
    extra.className = "participant-chip";
    extra.textContent = `ほか${participants.length - 80}名`;
    elements.participantList.append(extra);
  }

  elements.wheel.style.background = buildWheelBackground(participants.length);
  updateExpectedCount(participants.length);
  updateDrawAvailability(participants);
}

function appendPrizeLabel(parent, winner, prizeClassName = "winner-prize") {
  const name = document.createElement("span");
  name.className = "winner-name";
  name.textContent = winner.name;

  const prize = document.createElement("span");
  prize.className = prizeClassName;
  prize.textContent = winner.prize || "景品未設定";

  parent.append(name);
  parent.append(prize);
}

function updateExpectedCount(count = parseParticipants().length) {
  const expected = count * (state.probability / 100);
  elements.expectedCount.textContent = `${expected.toFixed(1)}名`;
  elements.probabilityOutput.value = `${state.probability}%`;
  elements.probabilityRange.value = state.probability;
  elements.probabilityNumber.value = state.probability;
}

function updateDrawAvailability(participants = parseParticipants()) {
  const available = getAvailableParticipants(participants);
  const hasEnoughParticipants = participants.length > 0 && available.length > 0;
  elements.drawButton.disabled = state.spinning || !hasEnoughParticipants;

  if (!participants.length) {
    elements.stageStatus.textContent = "参加者を入力してください";
  } else if (!available.length) {
    elements.stageStatus.textContent = "抽選できる参加者がいません";
  } else if (!state.spinning) {
    elements.stageStatus.textContent =
      state.mode === "single" ? `${available.length}名から1名を抽選` : `${participants.length}名を確率抽選`;
  }
}

function setMode(mode) {
  state.mode = mode;
  elements.modeTabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  });

  elements.probabilitySettings.hidden = mode !== "probability";
  elements.singleSettings.hidden = mode !== "single";
  elements.actualCount.textContent =
    mode === "probability"
      ? state.lastProbabilityCount === null
        ? "未抽選"
        : `${state.lastProbabilityCount}名`
      : "1名固定";
  updateDrawAvailability();
}

function getAvailableParticipants(participants) {
  if (state.mode !== "single" || !elements.excludePrevious.checked) return participants;
  return participants.filter((participant) => !state.previousWinnerNames.has(participant.name));
}

function chooseRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function pickResult(participants) {
  if (state.mode === "single") {
    const available = getAvailableParticipants(participants);
    const winner = chooseRandom(available);
    const assignedWinners = assignPrizes([winner]);
    const assignedWinner = assignedWinners[0];
    return {
      mode: "1名抽選",
      winners: assignedWinners,
      focusParticipant: assignedWinner,
      summary: `${assignedWinner.name} さんに ${assignedWinner.prize} が当たりました`
    };
  }

  const probability = state.probability / 100;
  const winners = participants.filter(() => Math.random() < probability);
  const assignedWinners = assignPrizes(winners);
  const focusParticipant = assignedWinners.length ? chooseRandom(assignedWinners) : chooseRandom(participants);
  return {
    mode: "確率抽選",
    winners: assignedWinners,
    focusParticipant,
    summary: winners.length ? `${winners.length}名が当選しました` : "今回は当選なしです"
  };
}

function targetRotationFor(participant, count) {
  if (!participant || count < 1) return state.rotation + 1800 + Math.random() * 360;
  const segment = 360 / count;
  const padding = Math.min(segment * 0.18, 10);
  const safeRange = Math.max(segment - padding * 2, segment * 0.45);
  const randomPointInSegment = padding + Math.random() * safeRange;
  const stopAngle = participant.originalIndex * segment + randomPointInSegment;
  const normalizedCurrent = ((state.rotation % 360) + 360) % 360;
  const targetAngle = 360 - stopAngle;
  const extraSpins = 5 + Math.floor(Math.random() * 4);
  const travel = (targetAngle - normalizedCurrent + 360) % 360;
  return state.rotation + extraSpins * 360 + travel;
}

function renderResult(result) {
  elements.resultEmpty.hidden = true;
  elements.resultContent.hidden = false;
  elements.resultMode.textContent = result.mode;
  elements.resultSummary.textContent = result.summary;
  elements.winnerList.innerHTML = "";

  if (!result.winners.length) {
    const chip = document.createElement("span");
    chip.className = "winner-chip no-winner";
    chip.textContent = "当選なし";
    elements.winnerList.append(chip);
  } else {
    result.winners.forEach((winner) => {
      const chip = document.createElement("span");
      chip.className = "winner-chip with-prize";
      appendPrizeLabel(chip, winner);
      elements.winnerList.append(chip);
    });
  }

  elements.actualCount.textContent =
    state.mode === "probability" ? `${result.winners.length}名` : "1名固定";
  if (state.mode === "probability") state.lastProbabilityCount = result.winners.length;
}

function renderHistory() {
  elements.historyList.innerHTML = "";
  elements.historyCount.textContent = `${state.history.length}回`;
  elements.historyEmpty.hidden = state.history.length > 0;

  state.history.slice(0, 20).forEach((entry, index) => {
    const item = document.createElement("li");
    const detail = document.createElement("span");
    item.textContent = `${state.history.length - index}. ${formatNames(entry.winners)}`;
    detail.textContent = `${entry.mode} / ${entry.time}`;
    item.append(detail);
    elements.historyList.append(item);
  });
}

function addHistory(result) {
  state.history.unshift({
    mode: result.mode,
    winners: result.winners,
    time: new Intl.DateTimeFormat("ja-JP", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    }).format(new Date())
  });
  uniqueWinnerNames(result.winners).forEach((name) => state.previousWinnerNames.add(name));
  renderHistory();
}

function launchBurst() {
  const burstColors = ["#247f74", "#d6533f", "#c9942f", "#6653a6", "#3187b7"];
  for (let index = 0; index < 28; index += 1) {
    const bit = document.createElement("span");
    const angle = (Math.PI * 2 * index) / 28;
    const distance = 90 + Math.random() * 150;
    bit.className = "burst";
    bit.style.setProperty("--burst-x", `${Math.cos(angle) * distance}px`);
    bit.style.setProperty("--burst-y", `${Math.sin(angle) * distance}px`);
    bit.style.setProperty("--burst-color", burstColors[index % burstColors.length]);
    elements.stagePanel.append(bit);
    bit.addEventListener("animationend", () => bit.remove(), { once: true });
  }
}

function resetCrackerLayer() {
  elements.crackerLayer.innerHTML = "";

  const left = document.createElement("span");
  left.className = "cracker cracker-left";
  elements.crackerLayer.append(left);

  const right = document.createElement("span");
  right.className = "cracker cracker-right";
  elements.crackerLayer.append(right);
}

function launchCrackers() {
  const burstColors = ["#247f74", "#d6533f", "#c9942f", "#6653a6", "#3187b7", "#f1cf63"];
  resetCrackerLayer();

  for (let index = 0; index < 70; index += 1) {
    const bit = document.createElement("span");
    const fromLeft = index % 2 === 0;
    const horizontal = (fromLeft ? 1 : -1) * (60 + Math.random() * 360);
    const vertical = -(90 + Math.random() * 300);
    bit.className = "cracker-bit";
    bit.style.setProperty("--start-x", fromLeft ? "42px" : "calc(100% - 42px)");
    bit.style.setProperty("--start-y", `${58 + Math.random() * 32}px`);
    bit.style.setProperty("--x", `${horizontal}px`);
    bit.style.setProperty("--y", `${vertical}px`);
    bit.style.setProperty("--r", `${Math.floor(Math.random() * 640 - 320)}deg`);
    bit.style.setProperty("--delay", `${Math.floor(Math.random() * 140)}ms`);
    bit.style.setProperty("--bit-w", `${6 + Math.random() * 9}px`);
    bit.style.setProperty("--bit-h", `${8 + Math.random() * 16}px`);
    bit.style.setProperty("--bit-color", burstColors[index % burstColors.length]);
    elements.crackerLayer.append(bit);
    bit.addEventListener("animationend", () => bit.remove(), { once: true });
  }
}

function showWinnerModal(result) {
  elements.modalTitle.textContent = result.winners.length ? "当選者発表" : "抽選結果";
  elements.modalSummary.textContent =
    result.winners.length === 1
      ? `${result.winners[0].name} さんに ${result.winners[0].prize} が当たりました`
      : result.winners.length
        ? `${result.winners.length}名に景品が当たりました`
        : "今回は当選なしです";
  elements.modalWinnerList.innerHTML = "";

  if (!result.winners.length) {
    const chip = document.createElement("span");
    chip.className = "modal-winner-chip no-winner";
    chip.textContent = "当選なし";
    elements.modalWinnerList.append(chip);
    resetCrackerLayer();
  } else {
    result.winners.forEach((winner) => {
      const chip = document.createElement("span");
      chip.className = "modal-winner-chip";
      appendPrizeLabel(chip, winner, "modal-prize");
      elements.modalWinnerList.append(chip);
    });
    launchCrackers();
  }

  elements.winnerModal.hidden = false;
  document.body.classList.add("modal-open");
  window.requestAnimationFrame(() => {
    elements.winnerModal.classList.add("is-open");
    elements.modalCloseButton.focus();
  });
}

function closeWinnerModal() {
  elements.winnerModal.classList.remove("is-open");
  document.body.classList.remove("modal-open");
  window.setTimeout(() => {
    elements.winnerModal.hidden = true;
  }, 220);
}

function finishDraw(result) {
  state.spinning = false;
  state.lastWinnerIds = new Set(result.winners.map((winner) => winner.id));
  elements.wheelLabel.textContent = result.winners.length === 1 ? result.winners[0].name : `${result.winners.length}名`;
  elements.stageStatus.textContent = result.summary;
  renderResult(result);
  addHistory(result);
  renderParticipants();
  if (result.winners.length) launchBurst();
  showWinnerModal(result);
}

function startDraw() {
  if (state.spinning) return;

  const participants = parseParticipants();
  const available = getAvailableParticipants(participants);
  if (!participants.length || !available.length) {
    updateDrawAvailability(participants);
    return;
  }

  const result = pickResult(participants);
  state.spinning = true;
  elements.drawButton.disabled = true;
  elements.stageStatus.textContent = "抽選中...";
  elements.wheelLabel.textContent = "Spin";

  const nextRotation = targetRotationFor(result.focusParticipant, participants.length);
  state.rotation = nextRotation;
  elements.wheel.style.transform = `rotate(${state.rotation}deg)`;

  window.setTimeout(() => finishDraw(result), 3850);
}

function shuffleParticipants() {
  const names = parseParticipants().map((participant) => participant.name);
  for (let index = names.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [names[index], names[target]] = [names[target], names[index]];
  }
  elements.namesInput.value = names.join("\n");
  state.lastWinnerIds.clear();
  renderParticipants();
}

function resetResults() {
  state.history = [];
  state.previousWinnerNames.clear();
  state.lastWinnerIds.clear();
  state.lastProbabilityCount = null;
  elements.resultEmpty.hidden = false;
  elements.resultContent.hidden = true;
  elements.resultMode.textContent = "未抽選";
  elements.actualCount.textContent = state.mode === "probability" ? "未抽選" : "1名固定";
  elements.wheelLabel.textContent = "Ready";
  if (!elements.winnerModal.hidden) closeWinnerModal();
  renderHistory();
  renderParticipants();
}

function bindEvents() {
  elements.namesInput.addEventListener("input", () => {
    state.lastWinnerIds.clear();
    renderParticipants();
  });

  elements.shuffleButton.addEventListener("click", shuffleParticipants);
  elements.sampleButton.addEventListener("click", () => {
    elements.namesInput.value = sampleNames.join("\n");
    elements.prizesInput.value = samplePrizes.join("\n");
    state.lastWinnerIds.clear();
    renderPrizeCount();
    renderParticipants();
  });
  elements.clearButton.addEventListener("click", () => {
    elements.namesInput.value = "";
    elements.prizesInput.value = "";
    state.lastWinnerIds.clear();
    renderPrizeCount();
    renderParticipants();
  });
  elements.clearHistoryButton.addEventListener("click", resetResults);
  elements.modalCloseButton.addEventListener("click", closeWinnerModal);
  elements.modalBackdrop.addEventListener("click", closeWinnerModal);
  elements.modalDrawAgainButton.addEventListener("click", () => {
    closeWinnerModal();
    window.setTimeout(startDraw, 260);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.winnerModal.hidden) closeWinnerModal();
  });

  elements.modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => setMode(tab.dataset.mode));
  });

  elements.probabilityRange.addEventListener("input", (event) => {
    state.probability = clampProbability(event.target.value);
    updateExpectedCount();
  });

  elements.probabilityNumber.addEventListener("input", (event) => {
    state.probability = clampProbability(event.target.value);
    updateExpectedCount();
  });

  elements.excludePrevious.addEventListener("change", () => updateDrawAvailability());
  elements.prizesInput.addEventListener("input", renderPrizeCount);
  elements.drawButton.addEventListener("click", startDraw);
}

function init() {
  elements.namesInput.value = sampleNames.join("\n");
  elements.prizesInput.value = samplePrizes.join("\n");
  bindEvents();
  setMode("probability");
  renderHistory();
  renderPrizeCount();
  renderParticipants();
}

init();
