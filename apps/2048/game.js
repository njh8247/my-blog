(function () {
  "use strict";

  var SIZE = 4;
  var BEST_KEY = "2048-best";
  var SWIPE_THRESHOLD = 25;

  var board = [];
  var score = 0;
  var best = 0;
  var gameOver = false;
  var won = false;
  var wonBannerShown = false;

  var boardEl = document.getElementById("board");
  var gridBgEl = document.getElementById("grid-bg");
  var tilesEl = document.getElementById("tiles");
  var scoreEl = document.getElementById("score");
  var bestEl = document.getElementById("best");
  var overlayEl = document.getElementById("overlay");
  var overlayMessageEl = document.getElementById("overlay-message");
  var overlayBtn = document.getElementById("overlay-btn");
  var overlayContinueBtn = document.getElementById("overlay-continue-btn");
  var newGameBtn = document.getElementById("new-game-btn");

  function createEmptyBoard() {
    var b = [];
    for (var r = 0; r < SIZE; r++) {
      var row = [];
      for (var c = 0; c < SIZE; c++) {
        row.push(0);
      }
      b.push(row);
    }
    return b;
  }

  function cloneBoard(b) {
    return b.map(function (row) {
      return row.slice();
    });
  }

  function boardsEqual(a, b) {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (a[r][c] !== b[r][c]) {
          return false;
        }
      }
    }
    return true;
  }

  function getEmptyCells(b) {
    var cells = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (b[r][c] === 0) {
          cells.push({ row: r, col: c });
        }
      }
    }
    return cells;
  }

  function spawnRandomTile() {
    var emptyCells = getEmptyCells(board);
    if (emptyCells.length === 0) {
      return null;
    }
    var cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    var value = Math.random() < 0.9 ? 2 : 4;
    board[cell.row][cell.col] = value;
    return cell;
  }

  function loadBest() {
    try {
      var stored = window.localStorage.getItem(BEST_KEY);
      var parsed = stored ? parseInt(stored, 10) : 0;
      return isNaN(parsed) ? 0 : parsed;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch (e) {
      /* localStorage unavailable — ignore */
    }
  }

  function updateBestScore() {
    if (score > best) {
      best = score;
      saveBest(best);
    }
  }

  // Slide + merge a single row (length SIZE) to the left.
  // Returns { row: newRow, gained: scoreGained, mergedIndices: [index,...] }
  function slideAndMergeRow(row) {
    var values = row.filter(function (v) {
      return v !== 0;
    });
    var result = [];
    var mergedIndices = [];
    var gained = 0;
    var i = 0;
    while (i < values.length) {
      if (i + 1 < values.length && values[i] === values[i + 1]) {
        var mergedValue = values[i] * 2;
        result.push(mergedValue);
        mergedIndices.push(result.length - 1);
        gained += mergedValue;
        i += 2;
      } else {
        result.push(values[i]);
        i += 1;
      }
    }
    while (result.length < SIZE) {
      result.push(0);
    }
    return { row: result, gained: gained, mergedIndices: mergedIndices };
  }

  function transpose(b) {
    var t = createEmptyBoard();
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        t[c][r] = b[r][c];
      }
    }
    return t;
  }

  function reverseRows(b) {
    return b.map(function (row) {
      return row.slice().reverse();
    });
  }

  // Applies slideAndMergeRow to every row of the board, left-aligned.
  // Returns { board: newBoard, gained: totalGained, mergedCells: [{row,col}] }
  function applyLeftMove(b) {
    var newBoard = [];
    var totalGained = 0;
    var mergedCells = [];
    for (var r = 0; r < SIZE; r++) {
      var res = slideAndMergeRow(b[r]);
      newBoard.push(res.row);
      totalGained += res.gained;
      res.mergedIndices.forEach(function (idx) {
        mergedCells.push({ row: r, col: idx });
      });
    }
    return { board: newBoard, gained: totalGained, mergedCells: mergedCells };
  }

  function move(direction) {
    if (gameOver) {
      return;
    }

    var working = cloneBoard(board);
    var mergedCells = [];
    var gained = 0;

    if (direction === "left") {
      var res = applyLeftMove(working);
      working = res.board;
      gained = res.gained;
      mergedCells = res.mergedCells;
    } else if (direction === "right") {
      var reversed = reverseRows(working);
      var resR = applyLeftMove(reversed);
      working = reverseRows(resR.board);
      gained = resR.gained;
      mergedCells = resR.mergedCells.map(function (cell) {
        return { row: cell.row, col: SIZE - 1 - cell.col };
      });
    } else if (direction === "up") {
      var transposed = transpose(working);
      var resU = applyLeftMove(transposed);
      working = transpose(resU.board);
      gained = resU.gained;
      mergedCells = resU.mergedCells.map(function (cell) {
        return { row: cell.col, col: cell.row };
      });
    } else if (direction === "down") {
      var transposedD = transpose(working);
      var reversedD = reverseRows(transposedD);
      var resD = applyLeftMove(reversedD);
      var unreversedD = reverseRows(resD.board);
      working = transpose(unreversedD);
      gained = resD.gained;
      mergedCells = resD.mergedCells.map(function (cell) {
        var col = SIZE - 1 - cell.col;
        return { row: col, col: cell.row };
      });
    } else {
      return;
    }

    if (boardsEqual(working, board)) {
      return;
    }

    board = working;
    score += gained;
    updateBestScore();

    var newCell = spawnRandomTile();

    checkWin();
    render({ mergedCells: mergedCells, newCell: newCell });
    checkGameOver();
  }

  function checkWin() {
    if (won) {
      return;
    }
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] === 2048) {
          won = true;
          return;
        }
      }
    }
  }

  function isMovePossible() {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] === 0) {
          return true;
        }
        var value = board[r][c];
        if (c + 1 < SIZE && board[r][c + 1] === value) {
          return true;
        }
        if (r + 1 < SIZE && board[r + 1][c] === value) {
          return true;
        }
      }
    }
    return false;
  }

  function checkGameOver() {
    if (!isMovePossible()) {
      gameOver = true;
      showOverlay("게임 오버!", false);
    }
  }

  function showOverlay(message, allowContinue) {
    overlayMessageEl.textContent = message;
    overlayEl.classList.remove("hidden");
    if (allowContinue) {
      overlayContinueBtn.classList.remove("hidden");
    } else {
      overlayContinueBtn.classList.add("hidden");
    }
  }

  function hideOverlay() {
    overlayEl.classList.add("hidden");
  }

  function buildGridBackground() {
    gridBgEl.innerHTML = "";
    for (var i = 0; i < SIZE * SIZE; i++) {
      var cell = document.createElement("div");
      cell.className = "grid-cell";
      gridBgEl.appendChild(cell);
    }
  }

  function tileClassForValue(value) {
    if (value > 2048) {
      return "tile-super";
    }
    return "";
  }

  function render(options) {
    options = options || {};
    var mergedCells = options.mergedCells || [];
    var newCell = options.newCell || null;

    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);

    tilesEl.innerHTML = "";

    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var value = board[r][c];
        if (value === 0) {
          continue;
        }
        var tile = document.createElement("div");
        tile.className = "tile " + tileClassForValue(value);
        tile.setAttribute("data-value", String(value));
        tile.style.gridColumnStart = String(c + 1);
        tile.style.gridRowStart = String(r + 1);
        tile.textContent = String(value);

        var isMerged = mergedCells.some(function (cell) {
          return cell.row === r && cell.col === c;
        });
        var isNew = newCell && newCell.row === r && newCell.col === c;

        if (isMerged) {
          tile.classList.add("merged");
        } else if (isNew) {
          tile.classList.add("new");
        }

        tilesEl.appendChild(tile);
      }
    }

    if (won && !wonBannerShown) {
      wonBannerShown = true;
      showOverlay("2048 달성! 계속 플레이할 수 있습니다.", true);
    }
  }

  function startNewGame() {
    board = createEmptyBoard();
    score = 0;
    gameOver = false;
    won = false;
    wonBannerShown = false;
    hideOverlay();
    spawnRandomTile();
    spawnRandomTile();
    render();
  }

  function handleKeydown(event) {
    var map = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down"
    };
    var direction = map[event.key];
    if (!direction) {
      return;
    }
    event.preventDefault();
    move(direction);
  }

  var touchStartX = 0;
  var touchStartY = 0;
  var touchActive = false;

  function handleTouchStart(event) {
    if (event.touches.length !== 1) {
      return;
    }
    touchActive = true;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  }

  function handleTouchMove(event) {
    if (touchActive) {
      event.preventDefault();
    }
  }

  function handleTouchEnd(event) {
    if (!touchActive) {
      return;
    }
    touchActive = false;
    var touch = event.changedTouches[0];
    var dx = touch.clientX - touchStartX;
    var dy = touch.clientY - touchStartY;

    if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) {
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      move(dx > 0 ? "right" : "left");
    } else {
      move(dy > 0 ? "down" : "up");
    }
  }

  function init() {
    best = loadBest();
    buildGridBackground();

    document.addEventListener("keydown", handleKeydown);

    boardEl.addEventListener("touchstart", handleTouchStart, { passive: true });
    boardEl.addEventListener("touchmove", handleTouchMove, { passive: false });
    boardEl.addEventListener("touchend", handleTouchEnd, { passive: true });

    newGameBtn.addEventListener("click", startNewGame);
    overlayBtn.addEventListener("click", startNewGame);
    overlayContinueBtn.addEventListener("click", hideOverlay);

    startNewGame();
  }

  init();
})();
