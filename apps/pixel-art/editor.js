(function () {
  "use strict";

  var GRID_SIZE = 16;
  var EXPORT_SCALE = 20;

  var PALETTE = [
    "#000000", "#ffffff", "#7f7f7f", "#c3c3c3",
    "#ff0000", "#ff7f27", "#ffff00", "#22b14c",
    "#00a2e8", "#3f48cc", "#a349a4", "#ff00ff",
    "#8b4513", "#ffc0cb", "#00ffff", "#804000"
  ];

  var pixelData = [];
  for (var r = 0; r < GRID_SIZE; r++) {
    var row = [];
    for (var c = 0; c < GRID_SIZE; c++) {
      row.push(null);
    }
    pixelData.push(row);
  }

  var state = {
    currentColor: "#000000",
    tool: "draw" // "draw" | "erase"
  };

  var isPainting = false;

  var paletteEl = document.getElementById("palette");
  var gridEl = document.getElementById("grid");
  var customColorEl = document.getElementById("customColor");
  var eraserBtn = document.getElementById("eraserBtn");
  var clearBtn = document.getElementById("clearBtn");
  var saveBtn = document.getElementById("saveBtn");

  var cellEls = [];

  function buildPalette() {
    PALETTE.forEach(function (color, index) {
      var swatch = document.createElement("button");
      swatch.type = "button";
      swatch.className = "swatch";
      swatch.style.backgroundColor = color;
      swatch.setAttribute("data-color", color);
      swatch.setAttribute("aria-label", "색상 " + color);
      if (index === 0) {
        swatch.classList.add("selected");
      }
      swatch.addEventListener("click", function () {
        selectColor(color, swatch);
      });
      paletteEl.appendChild(swatch);
    });
  }

  function clearSwatchSelection() {
    var selected = paletteEl.querySelectorAll(".swatch.selected");
    selected.forEach(function (el) {
      el.classList.remove("selected");
    });
  }

  function selectColor(color, swatchEl) {
    state.currentColor = color;
    state.tool = "draw";
    clearSwatchSelection();
    if (swatchEl) {
      swatchEl.classList.add("selected");
    }
    customColorEl.value = color;
    setEraserActive(false);
    gridEl.classList.remove("tool-erase");
  }

  function setEraserActive(active) {
    eraserBtn.setAttribute("aria-pressed", active ? "true" : "false");
  }

  function buildGrid() {
    for (var row = 0; row < GRID_SIZE; row++) {
      var cellRow = [];
      for (var col = 0; col < GRID_SIZE; col++) {
        var cell = document.createElement("div");
        cell.className = "cell";
        cell.setAttribute("data-row", String(row));
        cell.setAttribute("data-col", String(col));
        cell.setAttribute("role", "gridcell");
        gridEl.appendChild(cell);
        cellRow.push(cell);
      }
      cellEls.push(cellRow);
    }
  }

  function renderCell(row, col) {
    var color = pixelData[row][col];
    var cellEl = cellEls[row][col];
    if (color === null) {
      cellEl.style.backgroundColor = "";
      cellEl.classList.remove("painted");
    } else {
      cellEl.style.backgroundColor = color;
      cellEl.classList.add("painted");
    }
  }

  function renderAllCells() {
    for (var row = 0; row < GRID_SIZE; row++) {
      for (var col = 0; col < GRID_SIZE; col++) {
        renderCell(row, col);
      }
    }
  }

  function paintCell(row, col) {
    var newValue = state.tool === "erase" ? null : state.currentColor;
    if (pixelData[row][col] !== newValue) {
      pixelData[row][col] = newValue;
      renderCell(row, col);
    }
  }

  function cellFromPoint(clientX, clientY) {
    var el = document.elementFromPoint(clientX, clientY);
    if (!el || !el.hasAttribute || !el.hasAttribute("data-row")) {
      return null;
    }
    var row = parseInt(el.getAttribute("data-row"), 10);
    var col = parseInt(el.getAttribute("data-col"), 10);
    if (isNaN(row) || isNaN(col)) {
      return null;
    }
    return { row: row, col: col };
  }

  function handlePointerDown(e) {
    isPainting = true;
    var cell = cellFromPoint(e.clientX, e.clientY);
    if (cell) {
      paintCell(cell.row, cell.col);
    }
    if (gridEl.setPointerCapture) {
      try {
        gridEl.setPointerCapture(e.pointerId);
      } catch (err) {
        // ignore capture failures
      }
    }
  }

  function handlePointerMove(e) {
    if (!isPainting) {
      return;
    }
    e.preventDefault();
    var cell = cellFromPoint(e.clientX, e.clientY);
    if (cell) {
      paintCell(cell.row, cell.col);
    }
  }

  function handlePointerUp() {
    isPainting = false;
  }

  function clearAll() {
    var confirmed = window.confirm("전체 그림을 지우시겠습니까?");
    if (!confirmed) {
      return;
    }
    for (var row = 0; row < GRID_SIZE; row++) {
      for (var col = 0; col < GRID_SIZE; col++) {
        pixelData[row][col] = null;
      }
    }
    renderAllCells();
  }

  function exportToPng() {
    var exportCanvas = document.createElement("canvas");
    exportCanvas.width = GRID_SIZE * EXPORT_SCALE;
    exportCanvas.height = GRID_SIZE * EXPORT_SCALE;
    var ctx = exportCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    for (var row = 0; row < GRID_SIZE; row++) {
      for (var col = 0; col < GRID_SIZE; col++) {
        var color = pixelData[row][col];
        if (color === null) {
          continue;
        }
        ctx.fillStyle = color;
        ctx.fillRect(col * EXPORT_SCALE, row * EXPORT_SCALE, EXPORT_SCALE, EXPORT_SCALE);
      }
    }

    function triggerDownload(url) {
      var a = document.createElement("a");
      a.href = url;
      a.download = "pixel-art.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    if (exportCanvas.toBlob) {
      exportCanvas.toBlob(function (blob) {
        if (!blob) {
          return;
        }
        var url = URL.createObjectURL(blob);
        triggerDownload(url);
        setTimeout(function () {
          URL.revokeObjectURL(url);
        }, 0);
      }, "image/png");
    } else {
      var dataUrl = exportCanvas.toDataURL("image/png");
      triggerDownload(dataUrl);
    }
  }

  function init() {
    buildPalette();
    buildGrid();
    renderAllCells();

    gridEl.addEventListener("pointerdown", handlePointerDown);
    gridEl.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    customColorEl.addEventListener("input", function () {
      selectColor(customColorEl.value, null);
    });

    eraserBtn.addEventListener("click", function () {
      state.tool = "erase";
      clearSwatchSelection();
      setEraserActive(true);
      gridEl.classList.add("tool-erase");
    });

    clearBtn.addEventListener("click", clearAll);
    saveBtn.addEventListener("click", exportToPng);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
