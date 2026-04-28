const ALL_LEDGERS_VALUE = "__all__";
const REQUIRED_STORAGE_LAYOUT_VERSION = 2;
const VIEW_STATE_STORAGE_KEY = "local-ledger-view-state-v1";

const state = {
  data: getDefaultData(),
  visibleLedgerIds: [],
  storage: {
    mode: "server",
    key: "local-ledger-data",
  },
  filters: {
    startDate: "",
    endDate: "",
    completionMonth: "",
    paymentMethod: "",
    vendor: "",
    requester: "",
    description: "",
    foreignOnly: "",
    searchText: "",
  },
  visibleColumns: {
    select: true,
    date: true,
    completionMonth: true,
    paymentMethod: true,
    vendor: true,
    requester: true,
    incomeKrw: true,
    expenseKrw: true,
    benefitKrw: true,
    foreign: true,
    description: true,
    note: true,
    actions: true,
  },
  columnOrder: [],
  ui: {
    advancedFiltersOpen: false,
    columnControlsOpen: false,
    detailEntryId: null,
    bulkBarOpen: false,
  },
  sort: {
    key: "date",
    direction: "desc",
  },
  columnWidths: {
    select: 56,
    date: 120,
    completionMonth: 120,
    paymentMethod: 130,
    vendor: 160,
    requester: 110,
    incomeKrw: 140,
    expenseKrw: 140,
    benefitKrw: 150,
    foreign: 200,
    description: 220,
    note: 220,
    actions: 164,
  },
  manualColumnWidths: {},
  resize: null,
  selectedEntryIds: [],
};

const currencyFormatter = new Intl.NumberFormat("ko-KR");
const widthMeasureCanvas = document.createElement("canvas");
const widthMeasureContext = widthMeasureCanvas.getContext("2d");

function generateUuid() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const columns = [
  { key: "select", label: "선택" },
  { key: "date", label: "날짜" },
  { key: "completionMonth", label: "완료기준월" },
  { key: "paymentMethod", label: "결제 방법" },
  { key: "vendor", label: "거래처" },
  { key: "requester", label: "요청자" },
  { key: "incomeKrw", label: "수입", align: "right" },
  { key: "expenseKrw", label: "지출", align: "right" },
  { key: "benefitKrw", label: "결제 이익", align: "right" },
  { key: "foreign", label: "외화 기록" },
  { key: "description", label: "내역" },
  { key: "note", label: "추가 노트" },
  { key: "actions", label: "관리" },
];
const defaultColumnOrder = columns.map((column) => column.key);

const elements = {
  entryForm: document.querySelector("#entryForm"),
  entryId: document.querySelector("#entryId"),
  formStatus: document.querySelector("#formStatus"),
  foreignToggle: document.querySelector("#hasForeignCurrency"),
  foreignCurrencyFields: document.querySelector("#foreignCurrencyFields"),
  tableColGroup: document.querySelector("#tableColGroup"),
  tableBody: document.querySelector("#entriesTableBody"),
  tableHeadRow: document.querySelector("#tableHeadRow"),
  emptyStateTemplate: document.querySelector("#emptyStateTemplate"),
  entriesMobileList: document.querySelector("#entriesMobileList"),
  columnSelector: document.querySelector("#columnSelector"),
  selectedCount: document.querySelector("#selectedCount"),
  bulkBar: document.querySelector("#bulkBar"),
  bulkBarBody: document.querySelector("#bulkBarBody"),
  bulkHint: document.querySelector("#bulkHint"),
  toggleBulkBarButton: document.querySelector("#toggleBulkBarButton"),
  selectVisibleButton: document.querySelector("#selectVisibleButton"),
  clearSelectionButton: document.querySelector("#clearSelectionButton"),
  bulkMoveButton: document.querySelector("#bulkMoveButton"),
  openBulkEditButton: document.querySelector("#openBulkEditButton"),
  exportCsvButton: document.querySelector("#exportCsvButton"),
  exportJsonButton: document.querySelector("#exportJsonButton"),
  importJsonInput: document.querySelector("#importJsonInput"),
  restartServerButton: document.querySelector("#restartServerButton"),
  shutdownServerButton: document.querySelector("#shutdownServerButton"),
  resetButton: document.querySelector("#resetButton"),
  sumIncome: document.querySelector("#sumIncome"),
  sumExpense: document.querySelector("#sumExpense"),
  sumBenefit: document.querySelector("#sumBenefit"),
  sumNet: document.querySelector("#sumNet"),
  filterStartDate: document.querySelector("#filterStartDate"),
  filterEndDate: document.querySelector("#filterEndDate"),
  filterCompletionMonth: document.querySelector("#filterCompletionMonth"),
  filterPaymentMethod: document.querySelector("#filterPaymentMethod"),
  filterVendor: document.querySelector("#filterVendor"),
  filterRequester: document.querySelector("#filterRequester"),
  filterDescription: document.querySelector("#filterDescription"),
  filterForeignOnly: document.querySelector("#filterForeignOnly"),
  searchText: document.querySelector("#searchText"),
  paymentMethodOptions: document.querySelector("#paymentMethodOptions"),
  vendorOptions: document.querySelector("#vendorOptions"),
  requesterOptions: document.querySelector("#requesterOptions"),
  descriptionOptions: document.querySelector("#descriptionOptions"),
  favoritePaymentMethodList: document.querySelector("#favoritePaymentMethodList"),
  favoriteVendorList: document.querySelector("#favoriteVendorList"),
  favoriteRequesterList: document.querySelector("#favoriteRequesterList"),
  storageMode: document.querySelector("#storageMode"),
  toggleFiltersButton: document.querySelector("#toggleFiltersButton"),
  advancedFilters: document.querySelector("#advancedFilters"),
  filterHint: document.querySelector("#filterHint"),
  toggleColumnControlsButton: document.querySelector("#toggleColumnControlsButton"),
  columnControlsBody: document.querySelector("#columnControlsBody"),
  columnControlsHint: document.querySelector("#columnControlsHint"),
  ledgerSelect: document.querySelector("#ledgerSelect"),
  ledgerToggleList: document.querySelector("#ledgerToggleList"),
  selectAllLedgersButton: document.querySelector("#selectAllLedgersButton"),
  clearLedgerSelectionButton: document.querySelector("#clearLedgerSelectionButton"),
  createLedgerButton: document.querySelector("#createLedgerButton"),
  ledgerCount: document.querySelector("#ledgerCount"),
  removeLedgerButton: document.querySelector("#removeLedgerButton"),
  detailModal: document.querySelector("#detailModal"),
  detailModalTitle: document.querySelector("#detailModalTitle"),
  detailModalContent: document.querySelector("#detailModalContent"),
  closeDetailModalButton: document.querySelector("#closeDetailModalButton"),
  detailModalEditButton: document.querySelector("#detailModalEditButton"),
  detailModalDuplicateButton: document.querySelector("#detailModalDuplicateButton"),
  detailModalDeleteButton: document.querySelector("#detailModalDeleteButton"),
  bulkEditModal: document.querySelector("#bulkEditModal"),
  closeBulkEditModalButton: document.querySelector("#closeBulkEditModalButton"),
  bulkEditForm: document.querySelector("#bulkEditForm"),
  clearBulkFormButton: document.querySelector("#clearBulkFormButton"),
};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  state.columnOrder = [...defaultColumnOrder];
  const cachedViewState = readViewStateCache();
  applyCachedViewState(cachedViewState);
  wireEvents();
  setupNumericFormatting();
  setDefaultDate();
  await loadData();
  applyCachedActiveLedger(cachedViewState);
  render();
}

function wireEvents() {
  elements.entryForm.addEventListener("submit", handleSubmit);
  elements.foreignToggle.addEventListener("change", () => {
    elements.foreignCurrencyFields.classList.toggle("hidden", !elements.foreignToggle.checked);
  });
  elements.resetButton.addEventListener("click", resetForm);
  elements.exportCsvButton.addEventListener("click", exportCsv);
  elements.exportJsonButton.addEventListener("click", exportJson);
  elements.importJsonInput.addEventListener("change", importJson);
  elements.restartServerButton.addEventListener("click", restartServer);
  elements.shutdownServerButton.addEventListener("click", shutdownServer);
  elements.toggleFiltersButton.addEventListener("click", toggleAdvancedFilters);
  elements.toggleColumnControlsButton.addEventListener("click", toggleColumnControls);
  elements.ledgerSelect.addEventListener("change", handleLedgerSwitch);
  elements.selectAllLedgersButton.addEventListener("click", selectAllVisibleLedgers);
  elements.clearLedgerSelectionButton.addEventListener("click", clearVisibleLedgersToActive);
  elements.createLedgerButton.addEventListener("click", createLedger);
  elements.removeLedgerButton.addEventListener("click", removeCurrentLedger);
  elements.selectVisibleButton.addEventListener("click", selectVisibleEntries);
  elements.clearSelectionButton.addEventListener("click", clearSelection);
  if (elements.bulkMoveButton) {
    elements.bulkMoveButton.addEventListener("click", moveSelectedEntriesToLedger);
  }
  elements.openBulkEditButton.addEventListener("click", openBulkEditModal);
  elements.toggleBulkBarButton.addEventListener("click", toggleBulkBar);
  elements.closeDetailModalButton.addEventListener("click", closeDetailModal);
  elements.detailModal.addEventListener("click", (event) => {
    if (event.target === elements.detailModal) {
      closeDetailModal();
    }
  });
  elements.detailModalEditButton.addEventListener("click", editDetailEntry);
  elements.detailModalDuplicateButton?.addEventListener("click", duplicateDetailEntry);
  elements.detailModalDeleteButton.addEventListener("click", deleteDetailEntry);
  elements.closeBulkEditModalButton.addEventListener("click", closeBulkEditModal);
  elements.bulkEditModal.addEventListener("click", (event) => {
    if (event.target === elements.bulkEditModal) {
      closeBulkEditModal();
    }
  });
  elements.bulkEditForm.addEventListener("submit", applyBulkEdit);
  elements.clearBulkFormButton.addEventListener("click", () => elements.bulkEditForm.reset());

  document.querySelectorAll("[data-favorite-add]").forEach((button) => {
    button.addEventListener("click", () => addFavorite(button.dataset.favoriteAdd));
  });

  const filterKeys = [
    ["filterStartDate", "startDate"],
    ["filterEndDate", "endDate"],
    ["filterCompletionMonth", "completionMonth"],
    ["filterPaymentMethod", "paymentMethod"],
    ["filterVendor", "vendor"],
    ["filterRequester", "requester"],
    ["filterDescription", "description"],
    ["filterForeignOnly", "foreignOnly"],
    ["searchText", "searchText"],
  ];

  filterKeys.forEach(([elementKey, filterKey]) => {
    elements[elementKey].addEventListener("input", (event) => {
      state.filters[filterKey] = event.target.value.trim();
      render();
    });
    elements[elementKey].addEventListener("change", (event) => {
      state.filters[filterKey] = event.target.value.trim();
      render();
    });
  });

  document.addEventListener("mousemove", handleColumnResizeMove);
  document.addEventListener("mouseup", handleColumnResizeEnd);
}

async function loadData() {
  if (window.location.protocol === "file:") {
    state.storage.mode = "local";
    loadFromLocalStorage();
    normalizeData();
    renderStorageMode();
    return;
  }

  try {
    let response = await fetch("/api/ledger", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Server mode unavailable");
    }
    let payload = await response.json();
    if (needsServerStorageUpgrade(payload)) {
      payload = await tryAutoUpgradeServerStorage(payload);
    }
    state.data = payload;
    state.storage.mode = "server";
  } catch (error) {
    state.storage.mode = "local";
    loadFromLocalStorage();
  }

  normalizeData();
  renderStorageMode();
}

function needsServerStorageUpgrade(payload) {
  return Number(payload?.storageLayoutVersion || 0) < REQUIRED_STORAGE_LAYOUT_VERSION;
}

async function tryAutoUpgradeServerStorage(fallbackPayload) {
  try {
    await fetch("/api/restart", { method: "POST" });
    const upgraded = await waitForUpgradedServerData();
    if (upgraded) {
      return upgraded;
    }
  } catch (error) {
    // Fall back to the original payload below.
  }
  return fallbackPayload;
}

async function waitForUpgradedServerData(attempts = 12, delayMs = 750) {
  for (let index = 0; index < attempts; index += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    try {
      const response = await fetch("/api/ledger", { cache: "no-store" });
      if (!response.ok) {
        continue;
      }
      const payload = await response.json();
      if (!needsServerStorageUpgrade(payload)) {
        return payload;
      }
    } catch (error) {
      // Keep polling until the restarted server responds.
    }
  }
  return null;
}

function normalizeData() {
  const normalized = normalizeWorkspace(state.data);
  state.data = normalized;
  syncVisibleLedgers();
}

function render() {
  renderStorageMode();
  renderLedgerSwitcher();
  renderAdvancedFiltersState();
  renderColumnControlsState();
  renderColumnToggles();
  renderColGroup();
  renderHead();
  renderFilters();
  renderSuggestions();
  renderFavorites();
  renderTable();
  renderMobileList();
  renderSummary();
  renderDetailModal();
  renderSelectionState();
  persistViewStateCache();
}

function renderStorageMode() {
  if (state.storage.mode === "server") {
    elements.storageMode.textContent = "저장 방식: 장부별 로컬 JSON 파일(data/ledgers/*.json)";
    elements.restartServerButton.classList.remove("hidden");
    elements.shutdownServerButton.classList.remove("hidden");
    return;
  }

  elements.storageMode.textContent = "저장 방식: 브라우저 localStorage (필요 시 JSON 백업 권장)";
  elements.restartServerButton.classList.add("hidden");
  elements.shutdownServerButton.classList.add("hidden");
}

function renderLedgerSwitcher() {
  const ledgers = state.data.ledgers || [];
  elements.ledgerSelect.innerHTML = ledgers
    .map((ledger) => `<option value="${escapeAttribute(ledger.id)}">${escapeHtml(ledger.name)}</option>`)
    .join("");
  elements.ledgerSelect.value = state.data.activeLedgerId;
  elements.ledgerCount.textContent = `장부 ${ledgers.length}개 로드됨 · 조회 ${getVisibleLedgerIds().length}개 선택`;
  elements.ledgerSelect.disabled = ledgers.length === 0;
  elements.removeLedgerButton.disabled = ledgers.length === 0;
  elements.selectAllLedgersButton.disabled = ledgers.length === 0 || getVisibleLedgerIds().length === ledgers.length;
  elements.clearLedgerSelectionButton.disabled = ledgers.length === 0 || (getVisibleLedgerIds().length === 1 && isLedgerVisible(state.data.activeLedgerId));
  elements.ledgerToggleList.innerHTML = ledgers
    .map(
      (ledger) => `
        <label class="ledger-toggle ${isLedgerVisible(ledger.id) ? "active" : ""}">
          <input type="checkbox" data-ledger-toggle="${escapeAttribute(ledger.id)}" ${isLedgerVisible(ledger.id) ? "checked" : ""} />
          <span>${escapeHtml(ledger.name)}</span>
        </label>
      `
    )
    .join("");
  elements.ledgerToggleList.querySelectorAll("[data-ledger-toggle]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => toggleVisibleLedger(checkbox.dataset.ledgerToggle, checkbox.checked));
  });

  renderLedgerDependentState();
}

function renderLedgerDependentState() {
  const hasLedger = Boolean(getActiveLedger());
  elements.exportCsvButton.disabled = !hasLedger;
  elements.removeLedgerButton.disabled = !hasLedger;
  document.querySelectorAll("[data-favorite-add]").forEach((button) => {
    button.disabled = !hasLedger;
  });
  elements.entryForm.querySelectorAll("input, textarea, select, button").forEach((control) => {
    if (control.id === "importJsonInput" || control.id === "createLedgerButton") {
      return;
    }
    if (control.id === "resetButton") {
      control.disabled = !hasLedger;
      return;
    }
    if (control.type === "submit") {
      control.disabled = !hasLedger;
      return;
    }
    control.disabled = !hasLedger;
  });
  if (!hasLedger) {
    elements.formStatus.textContent = "장부가 없습니다. 새 장부를 만들거나 JSON을 불러오세요.";
  }
}

function renderAdvancedFiltersState() {
  elements.advancedFilters.classList.toggle("hidden", !state.ui.advancedFiltersOpen);
  elements.toggleFiltersButton.textContent = state.ui.advancedFiltersOpen ? "상세 조회 닫기" : "상세 조회 열기";
  elements.filterHint.textContent = state.ui.advancedFiltersOpen
    ? buildActiveFilterText()
    : getVisibleLedgerIds().length > 1
      ? "현재 여러 장부를 함께 조회 중입니다. 상세 조회를 열면 기간과 조건을 세부 조정할 수 있습니다."
      : "현재 선택한 조회 장부 기준으로 보고 있습니다. 상세 조회를 열면 기간과 조건을 세부 조정할 수 있습니다.";
}

function renderColumnControlsState() {
  elements.columnControlsBody.classList.toggle("hidden", !state.ui.columnControlsOpen);
  elements.toggleColumnControlsButton.textContent = state.ui.columnControlsOpen ? "표 열 설정 닫기" : "표 열 설정 열기";
  elements.columnControlsHint.textContent = state.ui.columnControlsOpen
    ? "체크로 표시 여부를 고르고, 열 순서는 표 헤더를 드래그해서 바꿀 수 있습니다."
    : "필요할 때만 열어서 표시 항목과 열 순서를 조정할 수 있습니다.";
}

function renderColGroup() {
  const visible = getOrderedVisibleColumns();
  elements.tableColGroup.innerHTML = visible
    .map((column) => `<col style="width: ${getColumnWidth(column)}px;" />`)
    .join("");
}

function renderHead() {
  const visible = getOrderedVisibleColumns();
  elements.tableHeadRow.innerHTML = visible
    .map((column) => {
      const alignClass = column.align === "right" ? "align-right" : "";
      if (column.key === "actions") {
        return `
          <th class="${alignClass}">
            <div class="th-inner">
              <span>${column.label}</span>
              <span class="resize-handle" data-resize-key="${column.key}"></span>
            </div>
          </th>
        `;
      }
      if (column.key === "select") {
        return `
          <th class="select-column">
            <input id="selectAllVisibleCheckbox" class="select-checkbox" type="checkbox" ${areAllVisibleSelected() ? "checked" : ""} />
          </th>
        `;
      }
      const isActive = state.sort.key === column.key;
      const arrow = isActive ? (state.sort.direction === "asc" ? "▲" : "▼") : "⇅";
      return `
        <th class="${alignClass}">
          <div class="th-inner">
            <button type="button" class="sort-button ${isActive ? "active" : ""}" data-sort-key="${column.key}">
              <span>${column.label}</span>
              <span class="sort-arrow">${arrow}</span>
            </button>
            <button
              type="button"
              class="column-drag-button"
              data-column-header="${column.key}"
              draggable="true"
              aria-label="${column.label} 열 이동"
              title="드래그해서 열 이동"
            >
              ≡
            </button>
            <span class="resize-handle" data-resize-key="${column.key}"></span>
          </div>
        </th>
      `;
    })
    .join("");

  elements.tableHeadRow.querySelectorAll("[data-sort-key]").forEach((button) => {
    button.addEventListener("click", () => toggleSort(button.dataset.sortKey));
  });

  elements.tableHeadRow.querySelectorAll("[data-resize-key]").forEach((handle) => {
    handle.addEventListener("mousedown", (event) => startColumnResize(event, handle.dataset.resizeKey));
  });

  elements.tableHeadRow.querySelectorAll("[data-column-header]").forEach((header) => {
    header.addEventListener("dragstart", handleColumnDragStart);
    header.addEventListener("dragover", handleColumnDragOver);
    header.addEventListener("drop", handleColumnDrop);
    header.addEventListener("dragend", handleColumnDragEnd);
  });

  const selectAll = document.querySelector("#selectAllVisibleCheckbox");
  if (selectAll) {
    selectAll.addEventListener("change", (event) => {
      if (event.target.checked) {
        selectVisibleEntries();
      } else {
        clearSelection();
      }
    });
  }
}

function renderColumnToggles() {
  const orderedColumns = getOrderedColumns();
  elements.columnSelector.innerHTML = orderedColumns
    .map(
      (column) => `
        <label class="column-toggle ${state.visibleColumns[column.key] ? "" : "is-muted"}">
          <input type="checkbox" data-column-key="${column.key}" ${state.visibleColumns[column.key] ? "checked" : ""} />
          <span>${column.label}</span>
        </label>
      `
    )
    .join("");

  elements.columnSelector.querySelectorAll("input[type='checkbox']").forEach((checkbox) => {
    checkbox.addEventListener("change", (event) => {
      state.visibleColumns[event.target.dataset.columnKey] = event.target.checked;
      render();
    });
  });
}

function renderFilters() {
  elements.filterStartDate.value = state.filters.startDate;
  elements.filterEndDate.value = state.filters.endDate;
  elements.filterCompletionMonth.value = state.filters.completionMonth;
  setSelectOptions(elements.filterPaymentMethod, getSuggestedValues("paymentMethod"), state.filters.paymentMethod);
  setSelectOptions(elements.filterVendor, getSuggestedValues("vendor"), state.filters.vendor);
  setSelectOptions(elements.filterRequester, getSuggestedValues("requester"), state.filters.requester);
  setSelectOptions(elements.filterDescription, getSuggestedValues("description"), state.filters.description);
  elements.filterForeignOnly.value = state.filters.foreignOnly;
  elements.searchText.value = state.filters.searchText;
}

function renderSuggestions() {
  setDatalistOptions(elements.paymentMethodOptions, getSuggestedValues("paymentMethod"));
  setDatalistOptions(elements.vendorOptions, getSuggestedValues("vendor"));
  setDatalistOptions(elements.requesterOptions, getSuggestedValues("requester"));
  setDatalistOptions(elements.descriptionOptions, getSuggestedValues("description"));
}

function renderFavorites() {
  renderFavoriteList("paymentMethod", elements.favoritePaymentMethodList);
  renderFavoriteList("vendor", elements.favoriteVendorList);
  renderFavoriteList("requester", elements.favoriteRequesterList);
}

function renderSummary() {
  const filtered = getFilteredEntries();
  const totals = filtered.reduce(
    (accumulator, entry) => {
      accumulator.income += entry.incomeKrw;
      accumulator.expense += entry.expenseKrw;
      accumulator.benefit += entry.benefitKrw;
      return accumulator;
    },
    { income: 0, expense: 0, benefit: 0 }
  );
  const net = totals.income - totals.expense + totals.benefit;

  elements.sumIncome.textContent = formatKrw(totals.income);
  elements.sumExpense.textContent = formatKrw(totals.expense);
  elements.sumBenefit.textContent = formatKrw(totals.benefit);
  elements.sumNet.textContent = formatKrw(net);
}

function renderTable() {
  const filteredEntries = getFilteredEntries();
  if (!filteredEntries.length) {
    elements.tableBody.innerHTML = "";
    elements.tableBody.append(elements.emptyStateTemplate.content.cloneNode(true));
    return;
  }

  const visible = getOrderedVisibleColumns();
  elements.tableBody.innerHTML = filteredEntries
    .map((entry) => {
      const cells = visible
        .map((column) => {
          if (column.key === "select") {
            return `<td class="select-column">${renderCell(entry, column.key)}</td>`;
          }
          const alignClass = column.align === "right" ? "align-right" : "";
          return `<td class="${alignClass}">${renderCell(entry, column.key)}</td>`;
        })
        .join("");
      return `<tr class="clickable-row" data-entry-id="${entry.id}">${cells}</tr>`;
    })
    .join("");

  elements.tableBody.querySelectorAll("[data-action='edit']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      beginEdit(button.dataset.id);
    });
  });

  elements.tableBody.querySelectorAll("[data-action='duplicate']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      duplicateEntry(button.dataset.id);
    });
  });

  elements.tableBody.querySelectorAll("[data-action='delete']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      removeEntry(button.dataset.id);
    });
  });

  elements.tableBody.querySelectorAll("[data-action='move']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      moveEntryToAnotherLedger(button.dataset.id);
    });
  });

  elements.tableBody.querySelectorAll("[data-entry-id]").forEach((row) => {
    row.addEventListener("click", () => openDetailModal(row.dataset.entryId));
  });

  elements.tableBody.querySelectorAll("[data-select-entry]").forEach((checkbox) => {
    checkbox.addEventListener("click", (event) => event.stopPropagation());
    checkbox.addEventListener("change", () => toggleEntrySelection(checkbox.dataset.selectEntry, checkbox.checked));
  });
}

function renderMobileList() {
  const filteredEntries = getFilteredEntries();
  if (!filteredEntries.length) {
    elements.entriesMobileList.innerHTML = `
      <div class="mobile-card">
        <div class="empty-state">현재 장부에는 아직 저장된 거래가 없습니다.</div>
      </div>
    `;
    return;
  }

  elements.entriesMobileList.innerHTML = filteredEntries
    .map(
      (entry) => `
        <article class="mobile-card clickable-card" data-entry-id="${entry.id}">
          <div class="mobile-card-top">
            <div>
              <input class="select-checkbox" type="checkbox" data-select-entry="${entry.id}" ${isEntrySelected(entry.id) ? "checked" : ""} />
              <h3 class="mobile-card-title">${escapeHtml(entry.description || "거래")}</h3>
              <div class="muted">${escapeHtml(entry.date)} · 완료 ${escapeHtml(entry.completionMonth || entry.date.slice(0, 7) || "-")} · ${escapeHtml(entry.vendor || "-")}${shouldShowLedgerBadge() ? ` · ${escapeHtml(entry._ledgerName || "")}` : ""}</div>
            </div>
            <span class="pill">${escapeHtml(entry.paymentMethod || "-")}</span>
          </div>
          <div class="mobile-meta">
            <div class="mobile-meta-block">
              <span class="mobile-meta-label">요청자</span>
              <strong>${escapeHtml(entry.requester || "-")}</strong>
            </div>
            <div class="mobile-meta-block">
              <span class="mobile-meta-label">수입</span>
              <strong class="amount-positive">${formatKrw(entry.incomeKrw)}</strong>
            </div>
            <div class="mobile-meta-block">
              <span class="mobile-meta-label">지출</span>
              <strong class="amount-negative">${formatKrw(entry.expenseKrw)}</strong>
            </div>
            <div class="mobile-meta-block">
              <span class="mobile-meta-label">결제 이익</span>
              <strong>${formatKrw(entry.benefitKrw)}</strong>
            </div>
            <div class="mobile-meta-block">
              <span class="mobile-meta-label">외화</span>
              <strong>${entry.hasForeignCurrency ? escapeHtml(buildForeignSummary(entry)) : "-"}</strong>
            </div>
          </div>
          ${entry.note ? `<p class="mobile-note">${escapeHtml(entry.note)}</p>` : ""}
          <div class="mobile-row-actions">
            <button type="button" class="secondary" data-action="edit" data-id="${entry.id}">수정</button>
            <button type="button" class="secondary" data-action="duplicate" data-id="${entry.id}">복제</button>
            <button type="button" class="secondary" data-action="move" data-id="${entry.id}">보내기</button>
            <button type="button" class="danger" data-action="delete" data-id="${entry.id}">삭제</button>
          </div>
        </article>
      `
    )
    .join("");

  elements.entriesMobileList.querySelectorAll("[data-action='edit']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      beginEdit(button.dataset.id);
    });
  });

  elements.entriesMobileList.querySelectorAll("[data-action='duplicate']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      duplicateEntry(button.dataset.id);
    });
  });

  elements.entriesMobileList.querySelectorAll("[data-action='delete']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      removeEntry(button.dataset.id);
    });
  });

  elements.entriesMobileList.querySelectorAll("[data-action='move']").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      moveEntryToAnotherLedger(button.dataset.id);
    });
  });

  elements.entriesMobileList.querySelectorAll("[data-entry-id]").forEach((card) => {
    card.addEventListener("click", () => openDetailModal(card.dataset.entryId));
  });

  elements.entriesMobileList.querySelectorAll("[data-select-entry]").forEach((checkbox) => {
    checkbox.addEventListener("click", (event) => event.stopPropagation());
    checkbox.addEventListener("change", () => toggleEntrySelection(checkbox.dataset.selectEntry, checkbox.checked));
  });
}

function renderCell(entry, key) {
  switch (key) {
    case "select":
      return `<input class="select-checkbox" type="checkbox" data-select-entry="${entry.id}" ${isEntrySelected(entry.id) ? "checked" : ""} />`;
    case "date":
      return `<span class="cell-text" title="${escapeAttribute(entry.date)}">${escapeHtml(entry.date)}</span>`;
    case "completionMonth":
      return `<span class="cell-text" title="${escapeAttribute(entry.completionMonth || "")}">${escapeHtml(entry.completionMonth || "")}</span>`;
    case "paymentMethod":
      return `<span class="pill">${escapeHtml(entry.paymentMethod)}</span>`;
    case "vendor":
    case "requester":
    case "note":
      return `<span class="cell-text" title="${escapeAttribute(entry[key] || "")}">${escapeHtml(entry[key] || "")}</span>`;
    case "description":
      return `
        <span class="cell-text" title="${escapeAttribute(entry[key] || "")}">
          ${shouldShowLedgerBadge() ? `<span class="ledger-badge">${escapeHtml(entry._ledgerName || "")}</span>` : ""}
          ${escapeHtml(entry[key] || "")}
        </span>
      `;
    case "incomeKrw":
      return entry.incomeKrw ? `<span class="amount-positive">${formatKrw(entry.incomeKrw)}</span>` : "";
    case "expenseKrw":
      return entry.expenseKrw ? `<span class="amount-negative">${formatKrw(entry.expenseKrw)}</span>` : "";
    case "benefitKrw":
      return entry.benefitKrw ? `<span>${formatKrw(entry.benefitKrw)}</span>` : "";
    case "foreign":
      return entry.hasForeignCurrency
        ? `<span class="foreign-summary" title="${escapeAttribute(buildForeignSummary(entry))}">${escapeHtml(buildForeignSummary(entry))}</span>`
        : "";
    case "actions":
      return `
        <div class="row-actions">
          <button type="button" class="table-action-button" title="수정" aria-label="수정" data-action="edit" data-id="${entry.id}">
            <span aria-hidden="true">✎</span>
          </button>
          <button type="button" class="table-action-button" title="복제" aria-label="복제" data-action="duplicate" data-id="${entry.id}">
            <span aria-hidden="true">⧉</span>
          </button>
          <button type="button" class="table-action-button" title="다른 장부로 보내기" aria-label="다른 장부로 보내기" data-action="move" data-id="${entry.id}">
            <span aria-hidden="true">⇄</span>
          </button>
          <button type="button" class="table-action-button danger" title="삭제" aria-label="삭제" data-action="delete" data-id="${entry.id}">
            <span aria-hidden="true">×</span>
          </button>
        </div>
      `;
    default:
      return "";
  }
}

function getOrderedColumns() {
  const orderedKeys = Array.isArray(state.columnOrder) && state.columnOrder.length
    ? state.columnOrder
    : defaultColumnOrder;
  const seen = new Set();
  const orderedColumns = orderedKeys
    .map((key) => columns.find((column) => column.key === key))
    .filter((column) => {
      if (!column || seen.has(column.key)) {
        return false;
      }
      seen.add(column.key);
      return true;
    });
  columns.forEach((column) => {
    if (!seen.has(column.key)) {
      orderedColumns.push(column);
    }
  });
  return orderedColumns;
}

function getOrderedVisibleColumns() {
  return getOrderedColumns().filter((column) => state.visibleColumns[column.key]);
}

function handleColumnDragStart(event) {
  const key = event.currentTarget.dataset.columnHeader;
  if (!key) {
    return;
  }
  state.ui.draggingColumnKey = key;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", key);
  event.currentTarget.classList.add("dragging");
}

function handleColumnDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
}

function handleColumnDrop(event) {
  event.preventDefault();
  const targetKey = event.currentTarget.dataset.columnHeader;
  const sourceKey = event.dataTransfer.getData("text/plain") || state.ui.draggingColumnKey;
  if (!sourceKey || !targetKey || sourceKey === targetKey) {
    return;
  }

  const nextOrder = [...getOrderedColumns().map((column) => column.key)];
  const sourceIndex = nextOrder.indexOf(sourceKey);
  const targetIndex = nextOrder.indexOf(targetKey);
  if (sourceIndex < 0 || targetIndex < 0) {
    return;
  }

  nextOrder.splice(sourceIndex, 1);
  nextOrder.splice(targetIndex, 0, sourceKey);
  state.columnOrder = nextOrder;
  render();
}

function handleColumnDragEnd(event) {
  state.ui.draggingColumnKey = null;
  event.currentTarget.classList.remove("dragging");
  elements.tableHeadRow.querySelectorAll("[data-column-header]").forEach((header) => {
    header.classList.remove("dragging");
  });
}

async function handleSubmit(event) {
  event.preventDefault();
  const ledger = getActiveLedger();
  if (!ledger) {
    return;
  }

  const formData = new FormData(elements.entryForm);
  const hasForeignCurrency = formData.get("hasForeignCurrency") === "on";
  const entry = {
    id: formData.get("entryId") || generateUuid(),
    date: formData.get("date"),
    completionMonth: normalizeMonth(formData.get("completionMonth")),
    paymentMethod: normalizeText(formData.get("paymentMethod")),
    vendor: normalizeText(formData.get("vendor")),
    requester: normalizeText(formData.get("requester")),
    incomeKrw: toNumber(formData.get("incomeKrw")),
    expenseKrw: toNumber(formData.get("expenseKrw")),
    benefitKrw: toNumber(formData.get("benefitKrw")),
    description: normalizeText(formData.get("description")),
    note: normalizeText(formData.get("note")),
    hasForeignCurrency,
    foreignCurrency: hasForeignCurrency ? normalizeText(formData.get("foreignCurrency")) : "",
    incomeForeign: hasForeignCurrency ? toDecimalNumber(formData.get("incomeForeign")) : 0,
    expenseForeign: hasForeignCurrency ? toDecimalNumber(formData.get("expenseForeign")) : 0,
    benefitForeign: hasForeignCurrency ? toDecimalNumber(formData.get("benefitForeign")) : 0,
    createdAt: new Date().toISOString(),
  };

  const hasDate = normalizeText(entry.date) !== "";
  const hasOtherValue =
    normalizeText(entry.paymentMethod) !== "" ||
    normalizeText(entry.vendor) !== "" ||
    normalizeText(entry.requester) !== "" ||
    entry.incomeKrw !== 0 ||
    entry.expenseKrw !== 0 ||
    entry.benefitKrw !== 0 ||
    normalizeText(entry.description) !== "" ||
    normalizeText(entry.note) !== "" ||
    (entry.hasForeignCurrency &&
      (normalizeText(entry.foreignCurrency) !== "" ||
        entry.incomeForeign !== 0 ||
        entry.expenseForeign !== 0 ||
        entry.benefitForeign !== 0));

  if (!hasDate || !hasOtherValue) {
    window.alert("날짜는 필수이고, 날짜 외 항목도 최소 하나는 입력해야 등록할 수 있습니다.");
    return;
  }

  const existingIndex = ledger.entries.findIndex((item) => item.id === entry.id);
  if (existingIndex >= 0) {
    entry.createdAt = ledger.entries[existingIndex].createdAt;
    ledger.entries[existingIndex] = entry;
  } else {
    ledger.entries.unshift(entry);
  }

  await persistData();
  resetForm();
  render();
}

function beginEdit(id) {
  const context = findLedgerByEntryId(id);
  const ledger = context?.ledger;
  const entry = context?.entry;
  if (!entry) {
    return;
  }

  if (ledger) {
    state.data.activeLedgerId = ledger.id;
  }

  elements.entryId.value = entry.id;
  document.querySelector("#date").value = entry.date;
  document.querySelector("#completionMonth").value = entry.completionMonth;
  document.querySelector("#paymentMethod").value = entry.paymentMethod;
  document.querySelector("#vendor").value = entry.vendor;
  document.querySelector("#requester").value = entry.requester;
  document.querySelector("#incomeKrw").value = entry.incomeKrw;
  document.querySelector("#expenseKrw").value = entry.expenseKrw;
  document.querySelector("#benefitKrw").value = entry.benefitKrw;
  document.querySelector("#description").value = entry.description;
  document.querySelector("#note").value = entry.note;
  elements.foreignToggle.checked = entry.hasForeignCurrency;
  elements.foreignCurrencyFields.classList.toggle("hidden", !entry.hasForeignCurrency);
  document.querySelector("#foreignCurrency").value = entry.foreignCurrency;
  document.querySelector("#incomeForeign").value = entry.incomeForeign;
  document.querySelector("#expenseForeign").value = entry.expenseForeign;
  document.querySelector("#benefitForeign").value = entry.benefitForeign;
  applyNumericFormatting();
  elements.formStatus.textContent = "수정 모드입니다.";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function removeEntry(id) {
  const context = findLedgerByEntryId(id);
  const ledger = context?.ledger;
  if (!ledger) {
    return;
  }

  const confirmed = window.confirm("이 거래를 삭제할까요?");
  if (!confirmed) {
    return;
  }

  ledger.entries = ledger.entries.filter((entry) => entry.id !== id);
  await persistData();
  render();
}

async function duplicateEntry(id) {
  const context = findLedgerByEntryId(id);
  const ledger = context?.ledger;
  const entry = context?.entry;
  if (!ledger || !entry) {
    return;
  }

  const duplicated = normalizeEntry({
    ...entry,
    id: generateUuid(),
    createdAt: new Date().toISOString(),
  });
  ledger.entries = ledger.entries || [];
  const sourceIndex = ledger.entries.findIndex((item) => item.id === id);
  if (sourceIndex >= 0) {
    ledger.entries.splice(sourceIndex, 0, duplicated);
  } else {
    ledger.entries.unshift(duplicated);
  }

  state.data.activeLedgerId = ledger.id;
  state.selectedEntryIds = [];
  const saved = await persistData();
  if (!saved) {
    return;
  }

  state.ui.detailEntryId = duplicated.id;
  render();
}

function pickTargetLedger(sourceLedger) {
  const candidates = (state.data.ledgers || []).filter((ledger) => ledger.id !== sourceLedger.id);
  if (!candidates.length) {
    window.alert("보낼 대상 장부가 없습니다. 먼저 장부를 하나 더 만들어주세요.");
    return null;
  }

  return pickLedgerFromCandidates(
    candidates,
    `어느 장부로 보낼까요? 번호 또는 장부 이름을 입력하세요.\n\n현재: ${sourceLedger.name}`
  );
}

function pickLedgerFromCandidates(candidates, titleText, defaultValue = "1") {
  const options = candidates.map((ledger, index) => `${index + 1}. ${ledger.name}`).join("\n");
  const answer = window.prompt(`${titleText}\n\n${options}`, defaultValue);
  if (answer === null) {
    return null;
  }

  const normalizedAnswer = normalizeText(answer);
  if (!normalizedAnswer) {
    window.alert("대상 장부를 입력해주세요.");
    return null;
  }

  const numericIndex = Number(normalizedAnswer);
  if (Number.isInteger(numericIndex) && numericIndex >= 1 && numericIndex <= candidates.length) {
    return candidates[numericIndex - 1];
  }

  const matchedByName = candidates.find((ledger) => ledger.name === normalizedAnswer);
  if (matchedByName) {
    return matchedByName;
  }

  window.alert("입력한 장부를 찾을 수 없습니다. 번호(예: 1) 또는 정확한 장부 이름을 입력해주세요.");
  return null;
}

async function moveEntryToAnotherLedger(id) {
  const context = findLedgerByEntryId(id);
  const sourceLedger = context?.ledger;
  const entry = context?.entry;
  if (!sourceLedger || !entry) {
    return;
  }

  const targetLedger = pickTargetLedger(sourceLedger);
  if (!targetLedger) {
    return;
  }

  const confirmed = window.confirm(
    `이 거래 1건을 "${sourceLedger.name}"에서 "${targetLedger.name}"으로 보낼까요?`
  );
  if (!confirmed) {
    return;
  }

  sourceLedger.entries = (sourceLedger.entries || []).filter((item) => item.id !== id);
  targetLedger.entries = targetLedger.entries || [];
  targetLedger.entries.unshift(entry);
  state.selectedEntryIds = state.selectedEntryIds.filter((entryId) => entryId !== id);

  const saved = await persistData();
  if (!saved) {
    return;
  }

  render();
  window.alert(`거래 1건을 "${targetLedger.name}"으로 보냈습니다.`);
}

async function moveSelectedEntriesToLedger() {
  if (!state.selectedEntryIds.length) {
    window.alert("먼저 이동할 항목을 선택해주세요.");
    return;
  }

  const contexts = state.selectedEntryIds
    .map((entryId) => ({ entryId, ...findLedgerByEntryId(entryId) }))
    .filter((context) => context.ledger && context.entry);
  if (!contexts.length) {
    window.alert("선택한 항목을 찾을 수 없습니다. 화면을 새로고침 후 다시 시도해주세요.");
    return;
  }

  const ledgers = state.data.ledgers || [];
  if (ledgers.length < 2) {
    window.alert("대상 장부가 없습니다. 먼저 장부를 하나 더 만들어주세요.");
    return;
  }

  const targetLedger = pickLedgerFromCandidates(
    ledgers,
    `선택한 거래 ${contexts.length}건을 어느 장부로 보낼까요? 번호 또는 장부 이름을 입력하세요.`
  );
  if (!targetLedger) {
    return;
  }

  const movable = contexts.filter((context) => context.ledger.id !== targetLedger.id);
  if (!movable.length) {
    window.alert("선택한 항목이 이미 모두 대상 장부에 있습니다.");
    return;
  }

  const skippedCount = contexts.length - movable.length;
  const confirmed = window.confirm(
    `선택 ${contexts.length}건 중 ${movable.length}건을 "${targetLedger.name}"으로 보낼까요?${skippedCount ? `\n(대상 장부에 이미 있는 ${skippedCount}건은 건너뜁니다.)` : ""}`
  );
  if (!confirmed) {
    return;
  }

  for (const context of movable) {
    context.ledger.entries = (context.ledger.entries || []).filter((item) => item.id !== context.entryId);
  }
  targetLedger.entries = targetLedger.entries || [];
  targetLedger.entries = [...movable.map((context) => context.entry), ...targetLedger.entries];

  const movedIds = new Set(movable.map((context) => context.entryId));
  state.selectedEntryIds = state.selectedEntryIds.filter((entryId) => !movedIds.has(entryId));

  const saved = await persistData();
  if (!saved) {
    return;
  }

  render();
  window.alert(`${movable.length}건을 "${targetLedger.name}"으로 보냈습니다.${skippedCount ? ` (건너뜀 ${skippedCount}건)` : ""}`);
}

function resetForm() {
  elements.entryForm.reset();
  elements.entryId.value = "";
  elements.formStatus.textContent = "새 항목을 입력 중입니다.";
  elements.foreignCurrencyFields.classList.add("hidden");
  setDefaultDate();
  document.querySelector("#completionMonth").value = "";
  document.querySelector("#incomeKrw").value = 0;
  document.querySelector("#expenseKrw").value = 0;
  document.querySelector("#benefitKrw").value = 0;
  document.querySelector("#incomeForeign").value = 0;
  document.querySelector("#expenseForeign").value = 0;
  document.querySelector("#benefitForeign").value = 0;
  applyNumericFormatting();
}

function renderSelectionState() {
  elements.selectedCount.textContent = `${state.selectedEntryIds.length}건 선택됨`;
  elements.openBulkEditButton.disabled = state.selectedEntryIds.length === 0;
  if (elements.bulkMoveButton) {
    elements.bulkMoveButton.disabled = state.selectedEntryIds.length === 0;
  }
  elements.clearSelectionButton.disabled = state.selectedEntryIds.length === 0;
  const shouldOpen = state.selectedEntryIds.length > 0 || state.ui.bulkBarOpen;
  elements.bulkBar.classList.toggle("bulk-bar-collapsed", !shouldOpen);
  elements.bulkBarBody.classList.toggle("hidden", !shouldOpen);
  elements.toggleBulkBarButton.textContent = shouldOpen ? "접기" : "열기";
  elements.bulkHint.textContent = state.selectedEntryIds.length > 0
    ? "선택된 항목에 날짜, 거래처, 결제 방법 등을 한 번에 적용할 수 있습니다."
    : "체크한 항목이 생기면 일괄 수정 창이 자동으로 열립니다.";
}

async function persistData() {
  if (state.storage.mode === "local") {
    localStorage.setItem(state.storage.key, JSON.stringify(state.data));
    return true;
  }

  const response = await fetch("/api/ledger", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state.data),
  });

  if (!response.ok) {
    window.alert("저장에 실패했습니다.");
    return false;
  }

  return true;
}

async function reloadServerWorkspace() {
  if (state.storage.mode !== "server") {
    return;
  }

  const response = await fetch("/api/ledger", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("서버에서 최신 장부 상태를 다시 읽지 못했습니다.");
  }
  state.data = await response.json();
  normalizeData();
}

function loadFromLocalStorage() {
  const saved = localStorage.getItem(state.storage.key);
  if (!saved) {
    state.data = getDefaultData();
    return;
  }

  try {
    state.data = JSON.parse(saved);
  } catch (error) {
    state.data = getDefaultData();
  }
}

function getFilteredEntries() {
  const entries = getAllVisibleEntries();

  return [...entries]
    .sort((left, right) => compareEntries(left, right, state.sort.key, state.sort.direction))
    .filter((entry) => {
      if (state.filters.startDate && entry.date < state.filters.startDate) return false;
      if (state.filters.endDate && entry.date > state.filters.endDate) return false;
      if (state.filters.completionMonth && entry.completionMonth !== state.filters.completionMonth) return false;
      if (state.filters.paymentMethod && entry.paymentMethod !== state.filters.paymentMethod) return false;
      if (state.filters.vendor && entry.vendor !== state.filters.vendor) return false;
      if (state.filters.requester && entry.requester !== state.filters.requester) return false;
      if (state.filters.description && entry.description !== state.filters.description) return false;
      if (state.filters.foreignOnly === "yes" && !entry.hasForeignCurrency) return false;
      if (state.filters.foreignOnly === "no" && entry.hasForeignCurrency) return false;
      if (state.filters.searchText) {
        const haystack = [entry.vendor, entry.description, entry.requester, entry.note, entry.paymentMethod]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(state.filters.searchText.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
}

function collectTopValues(key, limit = 8) {
  const counts = new Map();
  getAllVisibleEntries().forEach((entry) => {
    const value = normalizeText(entry[key]);
    if (!value) return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], "ko"))
    .slice(0, limit)
    .map(([value]) => value);
}

function getSuggestedValues(key) {
  const visibleIds = new Set(getVisibleLedgerIds());
  const favorites = [...new Set((state.data.ledgers || [])
    .filter((ledger) => visibleIds.has(ledger.id))
    .flatMap((ledger) => ledger.meta?.favorites?.[key] || []))];
  const frequent = collectTopValues(key, 10);
  return [...new Set([...favorites, ...frequent])];
}

function setSelectOptions(select, values, preferredValue = select.value) {
  const normalizedValues = preferredValue && !values.includes(preferredValue)
    ? [preferredValue, ...values]
    : values;
  const options = ['<option value="">전체</option>']
    .concat(normalizedValues.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`))
    .join("");
  select.innerHTML = options;
  select.value = preferredValue || "";
}

function setDatalistOptions(datalist, values) {
  datalist.innerHTML = values.map((value) => `<option value="${escapeAttribute(value)}"></option>`).join("");
}

function renderFavoriteList(key, container) {
  const ledger = getActiveLedger();
  const favorites = ledger?.meta?.favorites?.[key] || [];
  if (!favorites.length) {
    container.innerHTML = '<span class="muted">아직 없습니다.</span>';
    return;
  }

  container.innerHTML = favorites
    .map(
      (value) => `
        <span class="favorite-chip">
          ${escapeHtml(value)}
          <button type="button" class="favorite-remove" data-favorite-remove="${key}" data-favorite-value="${escapeAttribute(value)}">x</button>
        </span>
      `
    )
    .join("");

  container.querySelectorAll("[data-favorite-remove]").forEach((button) => {
    button.addEventListener("click", () => removeFavorite(button.dataset.favoriteRemove, button.dataset.favoriteValue));
  });
}

function exportCsv() {
  const ledger = getActiveLedger();
  const visibleEntries = getFilteredEntries();
  const header = [
    "날짜",
    "완료기준월",
    "결제 방법",
    "거래처",
    "요청자",
    "수입(KRW)",
    "지출(KRW)",
    "결제 이익(KRW)",
    "외화 종류",
    "수입(외화)",
    "지출(외화)",
    "결제 이익(외화)",
    "내역",
    "추가 노트",
  ];
  const rows = visibleEntries.map((entry) => [
    entry.date,
    entry.completionMonth,
    entry.paymentMethod,
    entry.vendor,
    entry.requester,
    entry.incomeKrw,
    entry.expenseKrw,
    entry.benefitKrw,
    entry.foreignCurrency,
    entry.incomeForeign,
    entry.expenseForeign,
    entry.benefitForeign,
    entry.description,
    entry.note,
  ]);

  const content = [header, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
  downloadFile(
    `${slugifyFilename(getVisibleLedgerIds().length > 1 ? "selected-ledgers" : ledger?.name || "ledger")}-${todayStamp()}.csv`,
    "\ufeff" + content,
    "text/csv;charset=utf-8;"
  );
}

function exportJson() {
  if (getVisibleLedgerIds().length > 1) {
    downloadFile(
      `selected-ledgers-${todayStamp()}.json`,
      JSON.stringify(buildVisibleWorkspaceExport(), null, 2),
      "application/json"
    );
    return;
  }
  const ledger = getActiveLedger();
  if (!ledger) {
    return;
  }
  downloadFile(
    `${slugifyFilename(ledger.name)}-${todayStamp()}.json`,
    JSON.stringify(ledger, null, 2),
    "application/json"
  );
}

async function importJson(event) {
  const files = [...(event.target.files || [])];
  if (!files.length) {
    return;
  }

  try {
    const existingSignatures = new Set((state.data.ledgers || []).map((ledger) => buildLedgerImportSignature(ledger)));
    const importedLedgers = [];
    let skippedDuplicates = 0;
    for (const file of files) {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ledgers = extractLedgersFromImport(parsed, file.name);
      ledgers.forEach((ledger) => {
        const signature = buildLedgerImportSignature(ledger);
        if (existingSignatures.has(signature)) {
          skippedDuplicates += 1;
          return;
        }
        existingSignatures.add(signature);
        importedLedgers.push(ledger);
      });
    }

    if (!importedLedgers.length) {
      if (skippedDuplicates > 0) {
        window.alert("이미 불러온 장부와 같은 내용이라서 중복 추가하지 않았습니다.");
        return;
      }
      throw new Error("불러올 수 있는 장부 데이터가 없습니다.");
    }

    const addedLedgers = importedLedgers.map((ledger) => {
      const uniqueLedger = ensureUniqueLedger(ledger, state.data.ledgers);
      state.data.ledgers.push(uniqueLedger);
      return uniqueLedger;
    });
    state.data.activeLedgerId = addedLedgers[addedLedgers.length - 1].id;
    state.visibleLedgerIds = [...new Set([...getVisibleLedgerIds(), ...addedLedgers.map((ledger) => ledger.id)])];
    normalizeData();

    await persistData();
    resetFilters();
    resetForm();
    render();
    const message = skippedDuplicates > 0
      ? `${importedLedgers.length}개 장부를 불러왔고, 중복 ${skippedDuplicates}개는 건너뛰었습니다.`
      : `${importedLedgers.length}개 장부를 불러왔습니다. 각 장부는 서로 섞이지 않고 따로 보관됩니다.`;
    window.alert(message);
  } catch (error) {
    window.alert(`불러오기에 실패했습니다: ${error.message}`);
  } finally {
    event.target.value = "";
  }
}

async function addFavorite(key) {
  const ledger = getActiveLedger();
  const input = document.querySelector(`#${key}`);
  const value = normalizeText(input.value);
  if (!ledger || !value) {
    window.alert("먼저 값을 입력한 뒤 고정을 눌러주세요.");
    return;
  }

  const favorites = ledger.meta.favorites[key] || [];
  if (!favorites.includes(value)) {
    ledger.meta.favorites[key] = [...favorites, value];
    await persistData();
    render();
  }
}

async function removeFavorite(key, value) {
  const ledger = getActiveLedger();
  if (!ledger) {
    return;
  }
  ledger.meta.favorites[key] = (ledger.meta.favorites[key] || []).filter((item) => item !== value);
  await persistData();
  render();
}

function toggleAdvancedFilters() {
  state.ui.advancedFiltersOpen = !state.ui.advancedFiltersOpen;
  renderAdvancedFiltersState();
  persistViewStateCache();
}

function toggleColumnControls() {
  state.ui.columnControlsOpen = !state.ui.columnControlsOpen;
  renderColumnControlsState();
  persistViewStateCache();
}

function buildActiveFilterText() {
  const active = [];
  if (state.filters.startDate || state.filters.endDate) {
    active.push(`기간 ${state.filters.startDate || "처음"} ~ ${state.filters.endDate || "현재"}`);
  }
  if (state.filters.completionMonth) active.push(`완료기준월 ${state.filters.completionMonth}`);
  if (state.filters.paymentMethod) active.push(`결제 ${state.filters.paymentMethod}`);
  if (state.filters.vendor) active.push(`거래처 ${state.filters.vendor}`);
  if (state.filters.requester) active.push(`요청자 ${state.filters.requester}`);
  if (state.filters.description) active.push(`내역 ${state.filters.description}`);
  if (state.filters.foreignOnly === "yes") active.push("외화만");
  if (state.filters.foreignOnly === "no") active.push("원화만");
  if (state.filters.searchText) active.push(`검색어 ${state.filters.searchText}`);
  if (active.length) {
    return `현재 필터: ${active.join(" / ")}`;
  }
  return getVisibleLedgerIds().length > 1
    ? "현재 필터 없음: 선택한 조회 장부들을 함께 보고 있습니다."
    : "현재 필터 없음: 선택한 조회 장부를 보고 있습니다.";
}

function buildForeignSummary(entry) {
  const amountParts = [
    entry.incomeForeign ? `수입 ${formatForeign(entry.incomeForeign)}` : "",
    entry.expenseForeign ? `지출 ${formatForeign(entry.expenseForeign)}` : "",
    entry.benefitForeign ? `이익 ${formatForeign(entry.benefitForeign)}` : "",
  ].filter(Boolean);

  if (!amountParts.length) {
    amountParts.push("금액 0");
  }

  return [entry.foreignCurrency || "외화", ...amountParts].join(" · ");
}

function renderDetailModal() {
  const entry = getDetailEntry();
  if (!entry) {
    elements.detailModal.classList.add("hidden");
    elements.detailModalContent.innerHTML = "";
    return;
  }

  elements.detailModal.classList.remove("hidden");
  elements.detailModalTitle.textContent = entry.description || "거래 상세";
  elements.detailModalContent.innerHTML = [
    detailItem("날짜", entry.date),
    detailItem("완료기준월", entry.completionMonth || entry.date.slice(0, 7) || "-"),
    detailItem("결제 방법", entry.paymentMethod),
    detailItem("거래처", entry.vendor),
    detailItem("요청자", entry.requester || "-"),
    detailItem("수입", formatKrw(entry.incomeKrw)),
    detailItem("지출", formatKrw(entry.expenseKrw)),
    detailItem("결제 이익", formatKrw(entry.benefitKrw)),
    detailItem("외화", entry.hasForeignCurrency ? buildForeignSummary(entry) : "-"),
    detailItem("내역 / 카테고리", entry.description || "-", true),
    detailItem("추가 노트", entry.note || "-", true),
  ].join("");
}

function detailItem(label, value, fullWidth = false) {
  return `
    <div class="modal-item ${fullWidth ? "full" : ""}">
      <span class="modal-label">${escapeHtml(label)}</span>
      <strong class="modal-value">${escapeHtml(value)}</strong>
    </div>
  `;
}

function openDetailModal(id) {
  state.ui.detailEntryId = id;
  renderDetailModal();
}

function closeDetailModal() {
  state.ui.detailEntryId = null;
  renderDetailModal();
}

function getDetailEntry() {
  return findLedgerByEntryId(state.ui.detailEntryId)?.entry || null;
}

function editDetailEntry() {
  const entry = getDetailEntry();
  if (!entry) {
    return;
  }
  closeDetailModal();
  beginEdit(entry.id);
}

async function deleteDetailEntry() {
  const entry = getDetailEntry();
  if (!entry) {
    return;
  }
  closeDetailModal();
  await removeEntry(entry.id);
}

async function duplicateDetailEntry() {
  const entry = getDetailEntry();
  if (!entry) {
    return;
  }
  await duplicateEntry(entry.id);
}

function isEntrySelected(id) {
  return state.selectedEntryIds.includes(id);
}

function toggleEntrySelection(id, checked) {
  const set = new Set(state.selectedEntryIds);
  if (checked) {
    set.add(id);
    state.ui.bulkBarOpen = true;
  } else {
    set.delete(id);
  }
  state.selectedEntryIds = [...set];
  renderSelectionState();
  renderHead();
}

function selectVisibleEntries() {
  state.selectedEntryIds = [...new Set(getFilteredEntries().map((entry) => entry.id))];
  render();
}

function clearSelection() {
  state.selectedEntryIds = [];
  state.ui.bulkBarOpen = false;
  render();
}

function areAllVisibleSelected() {
  const visibleIds = getFilteredEntries().map((entry) => entry.id);
  return visibleIds.length > 0 && visibleIds.every((id) => state.selectedEntryIds.includes(id));
}

function openBulkEditModal() {
  if (!state.selectedEntryIds.length) {
    window.alert("먼저 목록에서 항목을 선택해주세요.");
    return;
  }
  elements.bulkEditModal.classList.remove("hidden");
}

function toggleBulkBar() {
  state.ui.bulkBarOpen = !state.ui.bulkBarOpen;
  renderSelectionState();
  persistViewStateCache();
}

function closeBulkEditModal() {
  elements.bulkEditModal.classList.add("hidden");
}

async function applyBulkEdit(event) {
  event.preventDefault();
  const formData = new FormData(elements.bulkEditForm);
  const updates = {
    date: formData.get("bulkDate"),
    completionMonth: normalizeMonth(formData.get("bulkCompletionMonth")),
    paymentMethod: normalizeText(formData.get("bulkPaymentMethod")),
    vendor: normalizeText(formData.get("bulkVendor")),
    requester: normalizeText(formData.get("bulkRequester")),
    note: normalizeText(formData.get("bulkNote")),
  };

  const hasAnyUpdate = Object.values(updates).some((value) => value !== "");
  if (!hasAnyUpdate) {
    window.alert("적용할 값을 하나 이상 입력해주세요.");
    return;
  }

  for (const entryId of state.selectedEntryIds) {
    const context = findLedgerByEntryId(entryId);
    const entry = context?.entry;
    if (!entry) {
      continue;
    }
    if (updates.date) entry.date = updates.date;
    if (updates.completionMonth) entry.completionMonth = updates.completionMonth;
    if (updates.paymentMethod) entry.paymentMethod = updates.paymentMethod;
    if (updates.vendor) entry.vendor = updates.vendor;
    if (updates.requester) entry.requester = updates.requester;
    if (updates.note) entry.note = updates.note;
  }

  await persistData();
  closeBulkEditModal();
  clearSelection();
  elements.bulkEditForm.reset();
  render();
}

function toggleSort(key) {
  if (state.sort.key === key) {
    state.sort.direction = state.sort.direction === "asc" ? "desc" : "asc";
  } else {
    state.sort.key = key;
    state.sort.direction = key === "date" ? "desc" : "asc";
  }
  render();
}

function compareEntries(left, right, key, direction) {
  const multiplier = direction === "asc" ? 1 : -1;

  if (key === "date" || key === "completionMonth") {
    const leftValue = `${left[key] || ""}-${left.createdAt}`;
    const rightValue = `${right[key] || ""}-${right.createdAt}`;
    return leftValue.localeCompare(rightValue) * multiplier;
  }

  const numericKeys = new Set(["incomeKrw", "expenseKrw", "benefitKrw"]);
  if (numericKeys.has(key)) {
    return ((Number(left[key] || 0) - Number(right[key] || 0)) || left.createdAt.localeCompare(right.createdAt)) * multiplier;
  }

  if (key === "foreign") {
    const leftValue = buildForeignSummary(left);
    const rightValue = buildForeignSummary(right);
    return leftValue.localeCompare(rightValue, "ko") * multiplier;
  }

  return `${left[key] || ""}`.localeCompare(`${right[key] || ""}`, "ko") * multiplier;
}

function startColumnResize(event, key) {
  event.preventDefault();
  event.stopPropagation();
  state.resize = {
    key,
    startX: event.clientX,
    startWidth: getColumnWidth({ key }) || 140,
  };
  document.body.style.cursor = "col-resize";
  document.body.style.userSelect = "none";
}

function handleColumnResizeMove(event) {
  if (!state.resize) {
    return;
  }

  const delta = event.clientX - state.resize.startX;
  state.manualColumnWidths[state.resize.key] = Math.max(56, state.resize.startWidth + delta);
  renderColGroup();
}

function handleColumnResizeEnd() {
  if (!state.resize) {
    return;
  }

  state.resize = null;
  document.body.style.cursor = "";
  document.body.style.userSelect = "";
  persistViewStateCache();
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function shutdownServer() {
  if (state.storage.mode !== "server") {
    return;
  }

  const confirmed = window.confirm("장부 서버를 종료할까요? 현재 열려 있는 이 페이지도 곧 연결이 끊깁니다.");
  if (!confirmed) {
    return;
  }

  try {
    await fetch("/api/shutdown", { method: "POST" });
    elements.storageMode.textContent = "서버 종료 요청을 보냈습니다. 몇 초 뒤 페이지 연결이 끊길 수 있습니다.";
    elements.restartServerButton.classList.add("hidden");
    elements.shutdownServerButton.classList.add("hidden");
  } catch (error) {
    window.alert("서버 종료 요청에 실패했습니다.");
  }
}

async function restartServer() {
  if (state.storage.mode !== "server") {
    return;
  }

  const confirmed = window.confirm("장부 서버를 재시작할까요? 잠깐 연결이 끊긴 뒤 자동으로 다시 열립니다.");
  if (!confirmed) {
    return;
  }

  try {
    await fetch("/api/restart", { method: "POST" });
    elements.storageMode.textContent = "서버 재시작 요청을 보냈습니다. 잠시 후 자동으로 다시 연결합니다.";
    elements.restartServerButton.classList.add("hidden");
    elements.shutdownServerButton.classList.add("hidden");
    scheduleReconnect();
  } catch (error) {
    window.alert("서버 재시작 요청에 실패했습니다.");
  }
}

function scheduleReconnect(attempt = 0) {
  const nextAttempt = attempt + 1;
  window.setTimeout(async () => {
    try {
      const response = await fetch("/api/ledger", { cache: "no-store" });
      if (response.ok) {
        window.location.reload();
        return;
      }
    } catch (error) {
      // Retry until the restarted server responds.
    }

    if (nextAttempt < 12) {
      scheduleReconnect(nextAttempt);
    }
  }, Math.min(700 + attempt * 250, 2200));
}

function setDefaultDate() {
  document.querySelector("#date").value = getLocalDateString();
}

function formatKrw(value) {
  return `₩${currencyFormatter.format(Number(value || 0))}`;
}

function getColumnWidth(column) {
  return state.manualColumnWidths[column.key] || getAutoColumnWidth(column.key);
}

function getAutoColumnWidth(key) {
  const baseWidths = {
    select: 56,
    date: 124,
    completionMonth: 122,
    paymentMethod: 120,
    vendor: 148,
    requester: 108,
    incomeKrw: 120,
    expenseKrw: 120,
    benefitKrw: 130,
    foreign: 180,
    description: 160,
    note: 180,
    actions: 164,
  };
  const maxWidths = {
    select: 56,
    date: 136,
    completionMonth: 150,
    paymentMethod: 180,
    vendor: 220,
    requester: 160,
    incomeKrw: 150,
    expenseKrw: 150,
    benefitKrw: 170,
    foreign: 320,
    description: 300,
    note: 320,
    actions: 164,
  };

  if (key === "select" || key === "actions") {
    return baseWidths[key];
  }

  const column = columns.find((item) => item.key === key);
  const entries = getFilteredEntries().slice(0, 60);
  const labelWidth = measureTableTextWidth(column?.label || key, true);
  let widest = labelWidth;

  entries.forEach((entry) => {
    widest = Math.max(widest, measureTableTextWidth(getColumnPreviewText(entry, key)));
  });

  const paddingAllowance = key === "foreign" ? 44 : 56;
  return clampWidth(Math.ceil(widest + paddingAllowance), baseWidths[key] || 120, maxWidths[key] || 260);
}

function getColumnPreviewText(entry, key) {
  switch (key) {
    case "date":
      return entry.date || "0000-00-00";
    case "completionMonth":
      return entry.completionMonth || "";
    case "paymentMethod":
    case "vendor":
    case "requester":
    case "description":
    case "note":
      return entry[key] || "";
    case "incomeKrw":
    case "expenseKrw":
    case "benefitKrw":
      return formatKrw(entry[key] || 0);
    case "foreign":
      return entry.hasForeignCurrency ? buildForeignSummary(entry) : "-";
    default:
      return "";
  }
}

function measureTableTextWidth(text, bold = false) {
  if (!widthMeasureContext) {
    return `${text ?? ""}`.length * (bold ? 8.5 : 7.6);
  }
  widthMeasureContext.font = `${bold ? "700" : "500"} 14px Pretendard, Apple SD Gothic Neo, Noto Sans KR, sans-serif`;
  return widthMeasureContext.measureText(`${text ?? ""}`).width;
}

function clampWidth(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function formatForeign(value) {
  return Number(value || 0).toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

function csvEscape(value) {
  const stringValue = `${value ?? ""}`;
  const escaped = stringValue.replaceAll('"', '""');
  return `"${escaped}"`;
}

function normalizeText(value) {
  return `${value ?? ""}`.trim();
}

function normalizeMonth(value) {
  const normalized = normalizeText(value);
  return /^\d{4}-\d{2}$/.test(normalized) ? normalized : "";
}

function toNumber(value) {
  const evaluated = evaluateNumericExpression(value);
  return Number.isFinite(evaluated) ? Math.trunc(evaluated) : 0;
}

function toDecimalNumber(value) {
  const evaluated = evaluateNumericExpression(value);
  return Number.isFinite(evaluated) ? Number(evaluated.toFixed(2)) : 0;
}

function todayStamp() {
  return getLocalDateString();
}

function getLocalDateString() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60 * 1000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function getDefaultData() {
  return {
    version: 2,
    activeLedgerId: "",
    ledgers: [],
  };
}

function getDefaultLedger(name) {
  return {
    id: generateUuid(),
    name,
    storageFile: "",
    entries: [],
    meta: {
      defaultCurrency: "KRW",
      supportedForeignCurrencies: ["USD", "EUR"],
      favorites: {
        paymentMethod: [],
        vendor: [],
        requester: [],
      },
    },
  };
}

function normalizeWorkspace(rawData) {
  if (Array.isArray(rawData?.ledgers)) {
    const ledgers = rawData.ledgers.map((ledger, index) => normalizeLedger(ledger, ledger.name || `장부 ${index + 1}`));
    const activeLedgerId = ledgers.some((ledger) => ledger.id === rawData.activeLedgerId)
      ? rawData.activeLedgerId
      : ledgers[0]?.id || "";
    return {
      version: 2,
      activeLedgerId,
      ledgers,
    };
  }

  if (Array.isArray(rawData?.entries)) {
    const ledger = normalizeLedger(rawData, rawData?.name || "기본 장부");
    return {
      version: 2,
      activeLedgerId: ledger.id,
      ledgers: [ledger],
    };
  }

  return getDefaultData();
}

function normalizeLedger(rawLedger, fallbackName) {
  const defaults = getDefaultLedger(fallbackName);
  return {
    id: rawLedger?.id || generateUuid(),
    name: normalizeText(rawLedger?.name) || fallbackName,
    storageFile: rawLedger?.storageFile || "",
    entries: (rawLedger?.entries || []).map((entry) => normalizeEntry(entry)),
    meta: {
      ...defaults.meta,
      ...(rawLedger?.meta || {}),
      favorites: {
        ...defaults.meta.favorites,
        ...((rawLedger?.meta && rawLedger.meta.favorites) || {}),
      },
    },
  };
}

function normalizeEntry(entry) {
  return {
    id: entry.id || generateUuid(),
    date: entry.date || "",
    completionMonth: normalizeMonth(entry.completionMonth),
    paymentMethod: entry.paymentMethod || "",
    vendor: entry.vendor || "",
    requester: entry.requester || "",
    incomeKrw: Number(entry.incomeKrw || 0),
    expenseKrw: Number(entry.expenseKrw || 0),
    benefitKrw: Number(entry.benefitKrw || 0),
    description: entry.description || "",
    note: entry.note || "",
    hasForeignCurrency: Boolean(entry.hasForeignCurrency),
    foreignCurrency: entry.foreignCurrency || "",
    incomeForeign: Number(entry.incomeForeign || 0),
    expenseForeign: Number(entry.expenseForeign || 0),
    benefitForeign: Number(entry.benefitForeign || 0),
    createdAt: entry.createdAt || new Date().toISOString(),
  };
}

function getActiveLedger() {
  return state.data.ledgers.find((ledger) => ledger.id === state.data.activeLedgerId) || state.data.ledgers[0] || null;
}

async function handleLedgerSwitch(event) {
  state.data.activeLedgerId = event.target.value;
  resetFilters();
  resetForm();
  render();
}

async function createLedger() {
  const rawName = window.prompt("새 장부 이름을 입력해주세요.", `장부 ${state.data.ledgers.length + 1}`);
  if (rawName === null) {
    return;
  }

  const name = normalizeText(rawName);
  if (!name) {
    window.alert("장부 이름을 입력해주세요.");
    return;
  }

  const ledger = ensureUniqueLedger(getDefaultLedger(name), state.data.ledgers);
  const previousData = structuredClone(state.data);
  const previousVisibleLedgerIds = [...state.visibleLedgerIds];
  state.data.ledgers.push(ledger);
  state.data.activeLedgerId = ledger.id;
  state.visibleLedgerIds = [...new Set([...getVisibleLedgerIds(), ledger.id])];
  resetFilters();
  resetForm();

  try {
    const saved = await persistData();
    if (!saved) {
      throw new Error("저장 실패");
    }
    await reloadServerWorkspace();
    render();
  } catch (error) {
    state.data = previousData;
    state.visibleLedgerIds = previousVisibleLedgerIds;
    normalizeData();
    render();
    window.alert("새 장부 생성에 실패했습니다. 서버 재시작 후 다시 시도해주세요.");
  }
}

async function removeCurrentLedger() {
  if (state.data.ledgers.length === 0) {
    return;
  }

  const ledger = getActiveLedger();
  const confirmed = window.confirm(`"${ledger.name}" 장부를 제거할까요? 다른 장부와는 섞이지 않지만, 이 장부 자체는 목록에서 사라집니다.`);
  if (!confirmed) {
    return;
  }

  state.data.ledgers = state.data.ledgers.filter((item) => item.id !== ledger.id);
  state.visibleLedgerIds = getVisibleLedgerIds().filter((id) => id !== ledger.id);
  state.data.activeLedgerId = state.data.ledgers[0]?.id || "";
  resetFilters();
  resetForm();
  await persistData();
  render();
}

function resetFilters() {
  state.filters = {
    startDate: "",
    endDate: "",
    completionMonth: "",
    paymentMethod: "",
    vendor: "",
    requester: "",
    description: "",
    foreignOnly: "",
    searchText: "",
  };
  elements.filterStartDate.value = "";
  elements.filterEndDate.value = "";
  elements.filterCompletionMonth.value = "";
  elements.filterPaymentMethod.value = "";
  elements.filterVendor.value = "";
  elements.filterRequester.value = "";
  elements.filterDescription.value = "";
  elements.filterForeignOnly.value = "";
  elements.searchText.value = "";
}

function readViewStateCache() {
  try {
    const saved = localStorage.getItem(VIEW_STATE_STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    return null;
  }
}

function applyCachedViewState(viewState) {
  if (!viewState || typeof viewState !== "object") {
    return;
  }

  if (viewState.filters && typeof viewState.filters === "object") {
    state.filters = Object.fromEntries(
      Object.keys(state.filters).map((key) => [
        key,
        typeof viewState.filters[key] === "string" ? viewState.filters[key] : state.filters[key],
      ])
    );
  }

  if (viewState.visibleColumns && typeof viewState.visibleColumns === "object") {
    columns.forEach((column) => {
      if (typeof viewState.visibleColumns[column.key] === "boolean") {
        state.visibleColumns[column.key] = viewState.visibleColumns[column.key];
      }
    });
  }

  if (Array.isArray(viewState.columnOrder)) {
    const sanitizedOrder = viewState.columnOrder.filter((key) => columns.some((column) => column.key === key));
    state.columnOrder = [...new Set([...sanitizedOrder, ...defaultColumnOrder])];
  }

  if (viewState.sort && columns.some((column) => column.key === viewState.sort.key)) {
    state.sort = {
      key: viewState.sort.key,
      direction: viewState.sort.direction === "asc" ? "asc" : "desc",
    };
  }

  if (viewState.ui && typeof viewState.ui === "object") {
    state.ui.advancedFiltersOpen = Boolean(viewState.ui.advancedFiltersOpen);
    state.ui.columnControlsOpen = Boolean(viewState.ui.columnControlsOpen);
    state.ui.bulkBarOpen = Boolean(viewState.ui.bulkBarOpen);
  }

  if (viewState.manualColumnWidths && typeof viewState.manualColumnWidths === "object") {
    state.manualColumnWidths = Object.fromEntries(
      Object.entries(viewState.manualColumnWidths)
        .filter(([key, value]) => columns.some((column) => column.key === key) && Number.isFinite(Number(value)))
        .map(([key, value]) => [key, Math.max(56, Number(value))])
    );
  }

  if (Array.isArray(viewState.visibleLedgerIds)) {
    state.visibleLedgerIds = viewState.visibleLedgerIds.filter((ledgerId) => typeof ledgerId === "string");
  }
}

function applyCachedActiveLedger(viewState) {
  const cachedActiveLedgerId = normalizeText(viewState?.activeLedgerId);
  if (!cachedActiveLedgerId) {
    return;
  }

  if ((state.data.ledgers || []).some((ledger) => ledger.id === cachedActiveLedgerId)) {
    state.data.activeLedgerId = cachedActiveLedgerId;
  }
}

function persistViewStateCache() {
  try {
    localStorage.setItem(
      VIEW_STATE_STORAGE_KEY,
      JSON.stringify({
        filters: state.filters,
        visibleColumns: state.visibleColumns,
        columnOrder: state.columnOrder,
        sort: state.sort,
        ui: {
          advancedFiltersOpen: state.ui.advancedFiltersOpen,
          columnControlsOpen: state.ui.columnControlsOpen,
          bulkBarOpen: state.ui.bulkBarOpen,
        },
        manualColumnWidths: state.manualColumnWidths,
        visibleLedgerIds: getVisibleLedgerIds(),
        activeLedgerId: state.data.activeLedgerId,
      })
    );
  } catch (error) {
    // Ignore cache write failures and keep the UI usable.
  }
}

function getAllVisibleEntries() {
  const visibleIds = new Set(getVisibleLedgerIds());
  return (state.data.ledgers || [])
    .filter((ledger) => visibleIds.has(ledger.id))
    .flatMap((ledger) => (ledger.entries || []).map((entry) => ({ ...entry, _ledgerId: ledger.id, _ledgerName: ledger.name })));
}

function getVisibleLedgerIds() {
  const ledgerIds = (state.data.ledgers || []).map((ledger) => ledger.id);
  const visible = (state.visibleLedgerIds || []).filter((id) => ledgerIds.includes(id));
  return visible.length ? visible : ledgerIds;
}

function syncVisibleLedgers() {
  const ledgerIds = (state.data.ledgers || []).map((ledger) => ledger.id);
  const visible = (state.visibleLedgerIds || []).filter((id) => ledgerIds.includes(id));
  state.visibleLedgerIds = visible.length ? visible : [...ledgerIds];
}

function isLedgerVisible(ledgerId) {
  return getVisibleLedgerIds().includes(ledgerId);
}

function toggleVisibleLedger(ledgerId, checked) {
  const current = new Set(getVisibleLedgerIds());
  if (checked) {
    current.add(ledgerId);
  } else if (current.size > 1) {
    current.delete(ledgerId);
  } else {
    window.alert("조회 장부는 최소 1개 이상 선택되어야 합니다.");
  }
  state.visibleLedgerIds = [...current];
  render();
}

function selectAllVisibleLedgers() {
  state.visibleLedgerIds = (state.data.ledgers || []).map((ledger) => ledger.id);
  render();
}

function clearVisibleLedgersToActive() {
  const activeLedger = getActiveLedger();
  if (!activeLedger) {
    state.visibleLedgerIds = [];
    render();
    return;
  }
  state.visibleLedgerIds = [activeLedger.id];
  render();
}

function shouldShowLedgerBadge() {
  return getVisibleLedgerIds().length > 1;
}

function buildVisibleWorkspaceExport() {
  const visibleIds = new Set(getVisibleLedgerIds());
  return {
    version: 2,
    activeLedgerId: visibleIds.has(state.data.activeLedgerId) ? state.data.activeLedgerId : "",
    ledgers: (state.data.ledgers || []).filter((ledger) => visibleIds.has(ledger.id)),
  };
}

function findLedgerByEntryId(entryId) {
  for (const ledger of state.data.ledgers || []) {
    const entry = (ledger.entries || []).find((item) => item.id === entryId);
    if (entry) {
      return { ledger, entry };
    }
  }
  return null;
}

function extractLedgersFromImport(parsed, fileName) {
  const baseName = normalizeText(fileName.replace(/\.[^.]+$/, "")) || "불러온 장부";
  if (Array.isArray(parsed)) {
    return parsed.map((ledger, index) => {
      const normalized = normalizeLedger(ledger, `${baseName} ${index + 1}`);
      return {
        ...normalized,
        name: ensureImportName(normalized.name, baseName, parsed.length > 1 ? index + 1 : null),
      };
    });
  }

  if (Array.isArray(parsed?.ledgers)) {
    return parsed.ledgers.map((ledger, index) => {
      const normalized = normalizeLedger(ledger, ledger.name || `${baseName} ${index + 1}`);
      return {
        ...normalized,
        name: ensureImportName(normalized.name, baseName, parsed.ledgers.length > 1 ? index + 1 : null),
      };
    });
  }

  if (Array.isArray(parsed?.entries)) {
    return [normalizeLedger({ ...parsed, name: parsed.name || baseName }, baseName)];
  }

  if (parsed?.ledger && Array.isArray(parsed.ledger?.entries)) {
    return [normalizeLedger({ ...parsed.ledger, name: parsed.ledger.name || baseName }, baseName)];
  }

  throw new Error(`${fileName} 파일에 entries 또는 ledgers가 없습니다.`);
}

function ensureImportName(existingName, baseName, suffixIndex) {
  const normalizedName = normalizeText(existingName);
  if (normalizedName && normalizedName !== "기본 장부") {
    return normalizedName;
  }
  return suffixIndex ? `${baseName} ${suffixIndex}` : baseName;
}

function ensureUniqueLedger(ledger, existingLedgers) {
  const names = new Set(existingLedgers.map((item) => item.name));
  let candidateName = ledger.name;
  let counter = 2;
  while (names.has(candidateName)) {
    candidateName = `${ledger.name} (${counter})`;
    counter += 1;
  }

  return {
    ...ledger,
    id: generateUuid(),
    name: candidateName,
  };
}

function buildLedgerImportSignature(ledger) {
  const normalizedEntries = [...(ledger.entries || [])]
    .map((entry) => ({
      date: entry.date || "",
      completionMonth: normalizeMonth(entry.completionMonth),
      paymentMethod: entry.paymentMethod || "",
      vendor: entry.vendor || "",
      requester: entry.requester || "",
      incomeKrw: Number(entry.incomeKrw || 0),
      expenseKrw: Number(entry.expenseKrw || 0),
      benefitKrw: Number(entry.benefitKrw || 0),
      description: entry.description || "",
      note: entry.note || "",
      hasForeignCurrency: Boolean(entry.hasForeignCurrency),
      foreignCurrency: entry.foreignCurrency || "",
      incomeForeign: Number(entry.incomeForeign || 0),
      expenseForeign: Number(entry.expenseForeign || 0),
      benefitForeign: Number(entry.benefitForeign || 0),
      createdAt: entry.createdAt || "",
    }))
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right), "ko"));

  const favorites = ledger.meta?.favorites || {};
  return JSON.stringify({
    name: normalizeText(ledger.name),
    defaultCurrency: ledger.meta?.defaultCurrency || "KRW",
    supportedForeignCurrencies: [...(ledger.meta?.supportedForeignCurrencies || [])].sort(),
    favorites: {
      paymentMethod: [...(favorites.paymentMethod || [])].sort(),
      vendor: [...(favorites.vendor || [])].sort(),
      requester: [...(favorites.requester || [])].sort(),
    },
    entries: normalizedEntries,
  });
}

function escapeHtml(value) {
  return `${value ?? ""}`
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}

function setupNumericFormatting() {
  document.querySelectorAll("[data-number-format]").forEach((input) => {
    input.addEventListener("input", () => {
      const mode = input.dataset.numberFormat;
      if (looksLikeExpression(input.value)) {
        input.value = sanitizeExpressionInput(input.value, mode);
        return;
      }
      const caretFromEnd = input.value.length - input.selectionStart;
      const formatted = formatNumericInputValue(input.value, mode, { preserveLiteral: true });
      input.value = formatted;
      const nextPosition = Math.max(formatted.length - caretFromEnd, 0);
      input.setSelectionRange(nextPosition, nextPosition);
    });

    input.addEventListener("blur", () => {
      input.value = formatNumericInputValue(input.value, input.dataset.numberFormat);
    });
  });

  applyNumericFormatting();
}

function applyNumericFormatting() {
  document.querySelectorAll("[data-number-format]").forEach((input) => {
    input.value = formatNumericInputValue(input.value, input.dataset.numberFormat);
  });
}

function formatNumericInputValue(rawValue, mode, options = {}) {
  if (mode === "decimal" && options.preserveLiteral && isPlainDecimalLiteral(rawValue)) {
    return formatDecimalLiteralInput(rawValue, true);
  }

  const evaluated = evaluateNumericExpression(rawValue);
  if (Number.isFinite(evaluated)) {
    return mode === "decimal"
      ? formatDecimalNumber(evaluated)
      : formatIntegerDigits(String(Math.trunc(evaluated)));
  }

  const cleaned = `${rawValue ?? ""}`.replace(/[^\d.]/g, "");
  if (!cleaned) {
    return "0";
  }

  if (mode === "decimal") {
    return formatDecimalLiteralInput(cleaned, false);
  }

  return formatIntegerDigits(cleaned);
}

function isPlainDecimalLiteral(value) {
  return /^[\d.,\s]*$/.test(`${value ?? ""}`);
}

function formatDecimalLiteralInput(rawValue, preserveTrailingDot) {
  const cleaned = `${rawValue ?? ""}`.replace(/[^\d.]/g, "");
  if (!cleaned) {
    return "0";
  }

  const [integerPartRaw, ...rest] = cleaned.split(".");
  const decimalPart = rest.join("").slice(0, 2);
  const integerPart = formatIntegerDigits(integerPartRaw || "0");
  const hasTrailingDot = cleaned.endsWith(".") && !decimalPart;

  if (decimalPart) {
    return `${integerPart}.${decimalPart}`;
  }

  if (hasTrailingDot && preserveTrailingDot) {
    return `${integerPart}.`;
  }

  return integerPart;
}

function formatIntegerDigits(rawDigits) {
  const normalized = `${rawDigits ?? ""}`.replace(/\D/g, "") || "0";
  return Number(normalized).toLocaleString("ko-KR");
}

function formatDecimalNumber(value) {
  return Number(value).toLocaleString("ko-KR", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 0,
    maximumFractionDigits: 2,
  });
}

function looksLikeExpression(value) {
  return /[+\-*/()%]/.test(`${value ?? ""}`);
}

function sanitizeExpressionInput(value, mode) {
  const basePattern = mode === "decimal" ? /[^\d+\-*/().,%\s]/g : /[^\d+\-*/(),%\s]/g;
  return `${value ?? ""}`.replace(basePattern, "");
}

function evaluateNumericExpression(value) {
  const raw = `${value ?? ""}`.replaceAll(",", "").trim();
  if (!raw) {
    return 0;
  }
  if (!/^[\d+\-*/().%\s]+$/.test(raw)) {
    return Number(raw);
  }

  try {
    const tokens = tokenizeExpression(raw);
    const rpn = toReversePolish(tokens);
    return evaluateReversePolish(rpn);
  } catch (error) {
    return Number.NaN;
  }
}

function tokenizeExpression(expression) {
  const tokens = [];
  let index = 0;
  while (index < expression.length) {
    const char = expression[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (/[+\-*/()%]/.test(char)) {
      if (
        char === "-" &&
        (tokens.length === 0 || /[+\-*/(%]/.test(tokens[tokens.length - 1]))
      ) {
        let number = "-";
        index += 1;
        while (index < expression.length && /[\d.]/.test(expression[index])) {
          number += expression[index];
          index += 1;
        }
        if (number === "-") {
          tokens.push(char);
        } else {
          tokens.push(number);
        }
        continue;
      }
      tokens.push(char);
      index += 1;
      continue;
    }
    if (/[\d.]/.test(char)) {
      let number = "";
      while (index < expression.length && /[\d.]/.test(expression[index])) {
        number += expression[index];
        index += 1;
      }
      tokens.push(number);
      continue;
    }
    throw new Error("Invalid character");
  }
  return tokens;
}

function toReversePolish(tokens) {
  const output = [];
  const operators = [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 3 };

  tokens.forEach((token) => {
    if (!Number.isNaN(Number(token))) {
      output.push(token);
      return;
    }
    if (token === "(") {
      operators.push(token);
      return;
    }
    if (token === ")") {
      while (operators.length && operators[operators.length - 1] !== "(") {
        output.push(operators.pop());
      }
      operators.pop();
      return;
    }
    if (token === "%") {
      output.push(token);
      return;
    }
    while (
      operators.length &&
      operators[operators.length - 1] !== "(" &&
      precedence[operators[operators.length - 1]] >= precedence[token]
    ) {
      output.push(operators.pop());
    }
    operators.push(token);
  });

  while (operators.length) {
    output.push(operators.pop());
  }
  return output;
}

function evaluateReversePolish(tokens) {
  const stack = [];
  tokens.forEach((token) => {
    if (!Number.isNaN(Number(token))) {
      stack.push(Number(token));
      return;
    }
    if (token === "%") {
      const value = stack.pop();
      if (value === undefined) {
        throw new Error("Invalid expression");
      }
      stack.push(value / 100);
      return;
    }
    const right = stack.pop();
    const left = stack.pop();
    if (left === undefined || right === undefined) {
      throw new Error("Invalid expression");
    }
    switch (token) {
      case "+":
        stack.push(left + right);
        break;
      case "-":
        stack.push(left - right);
        break;
      case "*":
        stack.push(left * right);
        break;
      case "/":
        stack.push(right === 0 ? 0 : left / right);
        break;
      default:
        throw new Error("Unknown operator");
    }
  });
  if (stack.length !== 1) {
    throw new Error("Invalid expression");
  }
  return stack[0];
}

function slugifyFilename(value) {
  return normalizeText(value).replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, "-") || "ledger";
}
