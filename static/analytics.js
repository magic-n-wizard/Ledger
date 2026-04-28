const ALL_LEDGERS_VALUE = "__all__";
const ANALYTICS_VIEW_STATE_KEY = "local-ledger-analytics-view-state-v2";
const ANALYTICS_VERSION = "1.2.8";
const DESCRIPTION_SORT_OPTIONS = new Set(["description-asc", "description-desc", "amount-desc", "count-desc"]);
const TREND_PLOT_HEIGHT = 280;
const TREND_GUIDE_COUNT = 5;
const TREND_COLUMN_GAP = 18;
const TREND_DESKTOP_COLUMN_WIDTH = 140;
const TREND_MOBILE_COLUMN_WIDTH = 112;
const TREND_DAILY_DESKTOP_COLUMN_WIDTH = 96;
const TREND_DAILY_MOBILE_COLUMN_WIDTH = 78;
const TREND_POINT_RADIUS = 6;
const TREND_MIN_BAR_HEIGHT = 8;

const state = {
  data: getDefaultData(),
  storage: {
    mode: "server",
    key: "local-ledger-data",
  },
  filters: {
    ledgerId: ALL_LEDGERS_VALUE,
    dateBasis: "completion",
    startDate: "",
    endDate: "",
    paymentMethod: "",
    description: "",
    searchText: "",
  },
  ui: {
    activeRangePreset: "all",
    showTrend: false,
    descriptionSort: {
      key: "description",
      direction: "asc",
    },
  },
};

const elements = {
  storageMode: document.querySelector("#analyticsStorageMode"),
  ledgerSelect: document.querySelector("#analyticsLedgerSelect"),
  dateBasis: document.querySelector("#analyticsDateBasis"),
  startDate: document.querySelector("#analyticsStartDate"),
  endDate: document.querySelector("#analyticsEndDate"),
  paymentMethod: document.querySelector("#analyticsPaymentMethod"),
  searchText: document.querySelector("#analyticsSearchText"),
  descriptionText: document.querySelector("#analyticsDescriptionText"),
  clearFiltersButton: document.querySelector("#analyticsClearFiltersButton"),
  toggleTrendButton: document.querySelector("#toggleTrendButton"),
  filterHint: document.querySelector("#analyticsFilterHint"),
  compareHint: document.querySelector("#analyticsCompareHint"),
  totalIncome: document.querySelector("#analyticsIncome"),
  totalExpense: document.querySelector("#analyticsExpense"),
  totalBenefit: document.querySelector("#analyticsBenefit"),
  totalNet: document.querySelector("#analyticsNet"),
  totalProfit: document.querySelector("#analyticsTotalProfit"),
  totalCount: document.querySelector("#analyticsCount"),
  avgTicket: document.querySelector("#analyticsAvgTicket"),
  deltaNet: document.querySelector("#analyticsDeltaNet"),
  deltaExpense: document.querySelector("#analyticsDeltaExpense"),
  mirroredBalanceChart: document.querySelector("#mirroredBalanceChart"),
  descriptionBalanceChart: document.querySelector("#descriptionBalanceChart"),
  trendPanel: document.querySelector("#trendPanel"),
  trendTitle: document.querySelector("#analyticsTrendTitle"),
  monthlyTrendPane: document.querySelector("#monthlyTrendPane"),
  monthlyTrendChart: document.querySelector("#monthlyTrendChart"),
  weeklyTrendPane: document.querySelector("#weeklyTrendPane"),
  weeklyTrendChart: document.querySelector("#weeklyTrendChart"),
  dailyTrendPane: document.querySelector("#dailyTrendPane"),
  dailyTrendChart: document.querySelector("#dailyTrendChart"),
  cashflowRiverChart: document.querySelector("#cashflowRiverChart"),
  paymentMethodBreakdown: document.querySelector("#paymentMethodBreakdown"),
  vendorBreakdown: document.querySelector("#vendorBreakdown"),
  ledgerContributionChart: document.querySelector("#ledgerContributionChart"),
  weekdayHeatChart: document.querySelector("#weekdayHeatChart"),
  impactRadarList: document.querySelector("#impactRadarList"),
  methodRequesterMatrix: document.querySelector("#methodRequesterMatrix"),
  foreignCount: document.querySelector("#analyticsForeignCount"),
  foreignSummary: document.querySelector("#analyticsForeignSummary"),
  topVendor: document.querySelector("#analyticsTopVendor"),
  topVendorAmount: document.querySelector("#analyticsTopVendorAmount"),
  topPayment: document.querySelector("#analyticsTopPayment"),
  topPaymentAmount: document.querySelector("#analyticsTopPaymentAmount"),
  requesterBreakdown: document.querySelector("#requesterBreakdown"),
  rangePresetButtons: [...document.querySelectorAll("[data-range-preset]")],
  descriptionSummary: document.querySelector("#analyticsDescriptionSummary"),
  descriptionSortSelect: document.querySelector("#analyticsDescriptionSortSelect"),
};

window.LOCAL_LEDGER_ANALYTICS_VERSION = ANALYTICS_VERSION;

const currencyFormatter = new Intl.NumberFormat("ko-KR");
const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];
const VIEW_STATE_COOKIE_MAX_LENGTH = 3600;

function getEntryReportingDate(entry) {
  if (state.filters.dateBasis === "date") {
    return normalizeText(entry?.date);
  }
  const completionMonth = normalizeMonth(entry?.completionMonth);
  return completionMonth ? `${completionMonth}-01` : normalizeText(entry?.date);
}

function getEntryReportingMonth(entry) {
  if (state.filters.dateBasis === "date") {
    return normalizeText(entry?.date).slice(0, 7);
  }
  const completionMonth = normalizeMonth(entry?.completionMonth);
  return completionMonth || normalizeText(entry?.date).slice(0, 7);
}

function getCookieValue(name) {
  const normalizedName = encodeURIComponent(`${name ?? ""}`);
  const target = `${normalizedName}=`;
  const cookies = document.cookie.split(";");
  for (const cookie of cookies) {
    const trimmed = `${cookie ?? ""}`.trim();
    if (trimmed.startsWith(target)) {
      try {
        return decodeURIComponent(trimmed.slice(target.length));
      } catch (error) {
        return trimmed.slice(target.length);
      }
    }
  }
  return null;
}

function setCookieValue(name, rawValue) {
  if (!name) {
    return;
  }

  const value = `${rawValue ?? ""}`;
  if (!value || value.length > VIEW_STATE_COOKIE_MAX_LENGTH) {
    return;
  }

  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toUTCString();
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function readCachedItem(key) {
  try {
    const localValue = localStorage.getItem(`${key ?? ""}`);
    if (localValue !== null) {
      return localValue;
    }
  } catch (error) {
    // localStorage disabled in some privacy-restricted contexts.
  }

  return getCookieValue(`${key ?? ""}`);
}

function writeCachedItem(key, rawValue) {
  const normalizedKey = `${key ?? ""}`;
  if (!normalizedKey) {
    return false;
  }

  try {
    localStorage.setItem(normalizedKey, `${rawValue ?? ""}`);
    return true;
  } catch (error) {
    // continue with cookie fallback below
  }

  setCookieValue(normalizedKey, rawValue);
  return true;
}

document.addEventListener("DOMContentLoaded", init);

async function init() {
  wireEvents();
  await loadData();
  loadAnalyticsViewState();
  render();
}

function wireEvents() {
  elements.ledgerSelect.addEventListener("change", (event) => {
    state.filters.ledgerId = event.target.value;
    render();
  });
  elements.dateBasis?.addEventListener("change", (event) => {
    state.filters.dateBasis = event.target.value === "date" ? "date" : "completion";
    render();
  });
  elements.startDate.addEventListener("change", (event) => {
    state.filters.startDate = event.target.value;
    state.ui.activeRangePreset = "custom";
    render();
  });
  elements.endDate.addEventListener("change", (event) => {
    state.filters.endDate = event.target.value;
    state.ui.activeRangePreset = "custom";
    render();
  });
  elements.paymentMethod.addEventListener("change", (event) => {
    state.filters.paymentMethod = event.target.value;
    render();
  });
  elements.searchText.addEventListener("input", (event) => {
    state.filters.searchText = normalizeText(event.target.value);
    render();
  });
  elements.descriptionText?.addEventListener("change", (event) => {
    state.filters.description = normalizeText(event.target.value);
    render();
  });
  elements.clearFiltersButton.addEventListener("click", clearFilters);
  elements.toggleTrendButton?.addEventListener("click", () => {
    state.ui.showTrend = !state.ui.showTrend;
    render();
  });
  elements.rangePresetButtons.forEach((button) => {
    button.addEventListener("click", () => applyRangePreset(button.dataset.rangePreset));
  });
  if (elements.descriptionSortSelect) {
    elements.descriptionSortSelect.addEventListener("change", (event) => {
      const [key, direction] = `${event.target.value}`.split("-");
      state.ui.descriptionSort = {
        key: key === "count" ? "count" : key === "amount" ? "amount" : "description",
        direction: direction === "desc" ? "desc" : "asc",
      };
      render();
    });
  }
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
    const response = await fetch("/api/ledger", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Server mode unavailable");
    }
    state.data = await response.json();
    state.storage.mode = "server";
  } catch (error) {
    state.storage.mode = "local";
    loadFromLocalStorage();
  }

  normalizeData();
  renderStorageMode();
}

function loadAnalyticsViewState() {
  let savedState;
  try {
    savedState = readCachedItem(ANALYTICS_VIEW_STATE_KEY);
  } catch (error) {
    return;
  }
  if (!savedState) {
    return;
  }

  let parsedState;
  try {
    parsedState = JSON.parse(savedState);
  } catch (error) {
    return;
  }
  if (!parsedState || typeof parsedState !== "object") {
    return;
  }

  const ledgerIds = new Set((state.data.ledgers || []).map((ledger) => ledger.id));
  if (parsedState.filters && typeof parsedState.filters === "object") {
    const requestedLedgerId = `${parsedState.filters.ledgerId ?? ""}`.trim();
    state.filters.ledgerId = requestedLedgerId && ledgerIds.has(requestedLedgerId) ? requestedLedgerId : ALL_LEDGERS_VALUE;
    state.filters.dateBasis = parsedState.filters.dateBasis === "date" ? "date" : "completion";
    state.filters.startDate = `${parsedState.filters.startDate ?? ""}`.trim();
    state.filters.endDate = `${parsedState.filters.endDate ?? ""}`.trim();
    state.filters.description = `${parsedState.filters.description ?? ""}`.trim();
    state.filters.paymentMethod = `${parsedState.filters.paymentMethod ?? ""}`.trim();
    state.filters.searchText = `${parsedState.filters.searchText ?? ""}`.trim();
  }

  if (parsedState.ui && typeof parsedState.ui === "object") {
    state.ui.activeRangePreset = ["all", "thisMonth", "1m", "3m", "6m", "ytd", "custom"].includes(parsedState.ui.activeRangePreset)
      ? parsedState.ui.activeRangePreset
      : "all";
    const nextDescriptionSort = parseDescriptionSort(parsedState.ui.descriptionSort);
    if (nextDescriptionSort) {
      state.ui.descriptionSort = nextDescriptionSort;
    }
    state.ui.showTrend = Boolean(parsedState.ui.showTrend);
  }
}

function saveAnalyticsViewState() {
  const payload = {
    filters: {
      ledgerId: state.filters.ledgerId,
      dateBasis: state.filters.dateBasis,
      startDate: state.filters.startDate,
      endDate: state.filters.endDate,
      description: state.filters.description,
      paymentMethod: state.filters.paymentMethod,
      searchText: state.filters.searchText,
    },
    ui: {
      activeRangePreset: state.ui.activeRangePreset,
      showTrend: state.ui.showTrend,
      descriptionSort: state.ui.descriptionSort,
    },
  };

  try {
    writeCachedItem(ANALYTICS_VIEW_STATE_KEY, JSON.stringify(payload));
  } catch (error) {
    // Ignore localStorage failures in restricted environments.
  }
}

function render() {
  renderStorageMode();
  renderFilters();

  const entries = getFilteredEntries();
  const compare = getComparisonPayload();

  renderOverview(entries, compare);
  renderMirroredBalance(entries);
  renderDescriptionBalance(entries);
  renderTrendSection(entries);
  renderCashflowRiver(entries);
  renderPaymentMethodBreakdown(entries);
  renderVendorBreakdown(entries);
  renderLedgerContribution(entries);
  renderWeekdayHeat(entries);
  renderImpactRadar(entries);
  renderMethodRequesterMatrix(entries);
  renderSnapshot(entries);
  renderDescriptionSummary(entries);
  saveAnalyticsViewState();
}

function renderStorageMode() {
  elements.storageMode.textContent = state.storage.mode === "server"
    ? "저장 방식: 장부별 로컬 JSON 파일(data/ledgers/*.json)"
    : "저장 방식: 브라우저 localStorage";
}

function renderFilters() {
  const ledgers = state.data.ledgers || [];
  elements.ledgerSelect.innerHTML = [
    `<option value="${ALL_LEDGERS_VALUE}">전체 장부</option>`,
    ...ledgers.map((ledger) => `<option value="${escapeAttribute(ledger.id)}">${escapeHtml(ledger.name)}</option>`),
  ].join("");
  elements.ledgerSelect.value = ledgers.some((ledger) => ledger.id === state.filters.ledgerId)
    ? state.filters.ledgerId
    : ALL_LEDGERS_VALUE;
  if (elements.dateBasis) {
    elements.dateBasis.value = state.filters.dateBasis === "date" ? "date" : "completion";
  }

  const paymentMethods = collectDistinctValues("paymentMethod", getVisibleEntriesByLedgerFilter());
  elements.paymentMethod.innerHTML = ['<option value="">전체</option>']
    .concat(paymentMethods.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`))
    .join("");
  elements.paymentMethod.value = paymentMethods.includes(state.filters.paymentMethod) ? state.filters.paymentMethod : "";

  const descriptions = collectDistinctValues("description", getVisibleEntriesByLedgerFilter());
  elements.descriptionText.innerHTML = ['<option value="">전체</option>']
    .concat(descriptions.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`))
    .join("");
  if (elements.descriptionText) {
    elements.descriptionText.value = descriptions.includes(state.filters.description) ? state.filters.description : "";
  }

  elements.startDate.value = state.filters.startDate;
  elements.endDate.value = state.filters.endDate;
  elements.searchText.value = state.filters.searchText;

  const scopeLabel = state.filters.ledgerId === ALL_LEDGERS_VALUE
    ? "전체 장부"
    : (state.data.ledgers.find((ledger) => ledger.id === state.filters.ledgerId)?.name || "선택 장부");
  const periodLabel = state.filters.startDate || state.filters.endDate
    ? `${state.filters.startDate || "처음"} ~ ${state.filters.endDate || "현재"}`
    : "전체 기간";
  const basisLabel = state.filters.dateBasis === "date" ? "일반 날짜 기준" : "장부기준월 기준";
  const searchLabel = state.filters.searchText ? ` · 검색어 "${state.filters.searchText}"` : "";
  const descriptionLabel = state.filters.description ? ` · 내역 "${state.filters.description}"` : "";
  elements.filterHint.textContent = `${scopeLabel} · ${basisLabel} · ${periodLabel}${searchLabel}${descriptionLabel}`;

  elements.rangePresetButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.rangePreset === state.ui.activeRangePreset);
  });

  if (elements.toggleTrendButton) {
    elements.toggleTrendButton.textContent = state.ui.showTrend ? "흐름 그래프 숨기기" : "흐름 그래프 보기";
    elements.toggleTrendButton.classList.toggle("active", state.ui.showTrend);
  }

  if (elements.descriptionSortSelect) {
    const descriptionSort = state.ui.descriptionSort || { key: "description", direction: "asc" };
    const sortValue = `${descriptionSort.key || "description"}-${descriptionSort.direction === "desc" ? "desc" : "asc"}`;
    const hasSortOption = [...elements.descriptionSortSelect.options].some((option) => option.value === sortValue);
    if (!hasSortOption) {
      state.ui.descriptionSort = { key: "description", direction: "asc" };
      elements.descriptionSortSelect.value = "description-asc";
    } else {
      elements.descriptionSortSelect.value = sortValue;
    }
  }
}

function renderOverview(entries, compare) {
  if (!elements.totalIncome || !elements.totalExpense || !elements.totalBenefit || !elements.totalNet || !elements.totalProfit || !elements.totalCount || !elements.avgTicket || !elements.deltaNet || !elements.deltaExpense || !elements.compareHint) {
    return;
  }

  const totals = entries.reduce(
    (accumulator, entry) => {
      accumulator.income += entry.incomeKrw;
      accumulator.expense += entry.expenseKrw;
      accumulator.benefit += entry.benefitKrw;
      return accumulator;
    },
    { income: 0, expense: 0, benefit: 0 }
  );
  const net = totals.income - totals.expense;
  const totalProfit = net + totals.benefit;
  const avgTicket = entries.length ? (totals.income + totals.expense) / entries.length : 0;

  elements.totalIncome.textContent = formatKrw(totals.income);
  elements.totalExpense.textContent = formatKrw(totals.expense);
  elements.totalBenefit.textContent = formatKrw(totals.benefit);
  elements.totalNet.textContent = formatKrw(net);
  elements.totalProfit.textContent = formatKrw(totalProfit);
  elements.totalCount.textContent = `${entries.length}건`;
  elements.avgTicket.textContent = formatKrw(Math.round(avgTicket));

  if (!compare) {
    elements.deltaNet.textContent = "비교 불가";
    elements.deltaNet.classList.remove("delta-positive", "delta-negative");
    elements.deltaExpense.textContent = "이전 기간 기준을 만들 수 없습니다.";
    elements.compareHint.textContent = "기간 프리셋 또는 시작/종료일을 지정하면 이전 기간 자동 비교가 활성화됩니다.";
    return;
  }

  const previousNet = compare.previousTotals.income - compare.previousTotals.expense;
  const previousTotalProfit = previousNet + compare.previousTotals.benefit;
  const totalProfitDelta = totalProfit - previousTotalProfit;
  const expenseDelta = totals.expense - compare.previousTotals.expense;

  elements.deltaNet.textContent = `${totalProfitDelta >= 0 ? "+" : ""}${formatKrw(totalProfitDelta)}`;
  elements.deltaNet.classList.toggle("delta-positive", totalProfitDelta > 0);
  elements.deltaNet.classList.toggle("delta-negative", totalProfitDelta < 0);
  elements.deltaExpense.textContent = `지출 증감 ${expenseDelta >= 0 ? "+" : ""}${formatKrw(expenseDelta)}`;
  elements.compareHint.textContent = `비교 기준: ${compare.previousLabel} (${compare.previousEntries.length}건)`;
}

function renderMirroredBalance(entries) {
  if (!elements.mirroredBalanceChart) {
    return;
  }

  const grouped = new Map();

  entries.forEach((entry) => {
    const label = normalizeText(entry.requester) || "(미입력)";
    if (!grouped.has(label)) {
      grouped.set(label, { label, income: 0, expense: 0, benefit: 0 });
    }
    const bucket = grouped.get(label);
    bucket.income += entry.incomeKrw;
    bucket.expense += entry.expenseKrw;
    bucket.benefit += entry.benefitKrw;
  });

  const rows = [...grouped.values()]
    .map((item) => ({
      ...item,
      volume: item.income + item.expense,
      totalProfit: item.income - item.expense + item.benefit,
    }))
    .filter((item) => item.volume > 0)
    .sort((left, right) => right.volume - left.volume || left.label.localeCompare(right.label, "ko"))
    .slice(0, 8);

  if (!rows.length) {
    elements.mirroredBalanceChart.innerHTML = `<div class="empty-state">균형 차트를 그릴 데이터가 없습니다.</div>`;
    return;
  }

  const maxValue = Math.max(...rows.flatMap((row) => [row.income, row.expense]), 1);
  elements.mirroredBalanceChart.innerHTML = rows
    .map((row) => {
      const expenseWidth = Math.max((row.expense / maxValue) * 100, row.expense ? 6 : 0);
      const incomeWidth = Math.max((row.income / maxValue) * 100, row.income ? 6 : 0);
      const netClass = row.totalProfit > 0 ? "positive" : row.totalProfit < 0 ? "negative" : "";
      return `
        <article class="mirrored-row">
          <div class="mirrored-value mirrored-value-left">${row.expense ? formatKrw(row.expense) : "-"}</div>
          <div class="mirrored-track-wrap">
            <div class="mirrored-half mirrored-half-left">
              <div class="mirrored-bar expense" style="width:${expenseWidth}%"></div>
            </div>
            <div class="mirrored-center">
              <strong>${escapeHtml(row.label)}</strong>
              <span class="${netClass}">총이익 ${formatKrw(row.totalProfit)}</span>
            </div>
            <div class="mirrored-half mirrored-half-right">
              <div class="mirrored-bar income" style="width:${incomeWidth}%"></div>
            </div>
          </div>
          <div class="mirrored-value mirrored-value-right">${row.income ? formatKrw(row.income) : "-"}</div>
        </article>
      `;
    })
    .join("");
}

function renderDescriptionBalance(entries) {
  if (!elements.descriptionBalanceChart) {
    return;
  }

  const grouped = new Map();

  entries.forEach((entry) => {
    const label = normalizeText(entry.description) || "(내역 미입력)";
    if (!grouped.has(label)) {
      grouped.set(label, { label, income: 0, expense: 0, benefit: 0 });
    }
    const bucket = grouped.get(label);
    bucket.income += entry.incomeKrw;
    bucket.expense += entry.expenseKrw;
    bucket.benefit += entry.benefitKrw;
  });

  const rows = [...grouped.values()]
    .map((item) => ({
      ...item,
      volume: item.income + item.expense,
      totalProfit: item.income - item.expense + item.benefit,
    }))
    .filter((item) => item.volume > 0)
    .sort((left, right) => right.volume - left.volume || left.label.localeCompare(right.label, "ko"))
    .slice(0, 10);

  if (!rows.length) {
    elements.descriptionBalanceChart.innerHTML = `<div class="empty-state">항목별 균형 차트를 그릴 데이터가 없습니다.</div>`;
    return;
  }

  const maxValue = Math.max(...rows.flatMap((row) => [row.income, row.expense]), 1);
  elements.descriptionBalanceChart.innerHTML = rows
    .map((row) => {
      const expenseWidth = Math.max((row.expense / maxValue) * 100, row.expense ? 6 : 0);
      const incomeWidth = Math.max((row.income / maxValue) * 100, row.income ? 6 : 0);
      const netClass = row.totalProfit > 0 ? "positive" : row.totalProfit < 0 ? "negative" : "";
      return `
        <article class="mirrored-row">
          <div class="mirrored-value mirrored-value-left">${row.expense ? formatKrw(row.expense) : "-"}</div>
          <div class="mirrored-track-wrap">
            <div class="mirrored-half mirrored-half-left">
              <div class="mirrored-bar expense" style="width:${expenseWidth}%"></div>
            </div>
            <div class="mirrored-center">
              <strong>${escapeHtml(row.label)}</strong>
              <span class="${netClass}">총이익 ${formatKrw(row.totalProfit)}</span>
            </div>
            <div class="mirrored-half mirrored-half-right">
              <div class="mirrored-bar income" style="width:${incomeWidth}%"></div>
            </div>
          </div>
          <div class="mirrored-value mirrored-value-right">${row.income ? formatKrw(row.income) : "-"}</div>
        </article>
      `;
    })
    .join("");
}

function renderMonthlyTrend(entries) {
  if (!elements.monthlyTrendChart) {
    return;
  }
  const rows = fillMonthsUntilCurrent(buildMonthlyRows(entries));
  renderTrendChart(elements.monthlyTrendChart, rows, (row) => row.month);
}

function renderWeeklyTrend(entries) {
  if (!elements.weeklyTrendChart) {
    return;
  }
  const rows = fillWeeksUntilCurrent(buildWeeklyRows(entries));
  renderTrendChart(elements.weeklyTrendChart, rows, (row) => row.weekLabel);
}

function renderTrendSection(entries) {
  const showTrend = Boolean(state.ui.showTrend);
  const dailyOnly = shouldShowDailyTrend();
  const monthlyOnly = state.filters.dateBasis === "completion";

  if (elements.trendPanel) {
    elements.trendPanel.hidden = !showTrend;
  }

  if (elements.trendTitle) {
    elements.trendTitle.textContent = dailyOnly ? "일별 흐름" : monthlyOnly ? "월별 흐름" : "월별 / 주별 흐름";
  }

  if (!showTrend) {
    if (elements.monthlyTrendChart) {
      elements.monthlyTrendChart.innerHTML = "";
    }
    if (elements.weeklyTrendChart) {
      elements.weeklyTrendChart.innerHTML = "";
    }
    if (elements.dailyTrendChart) {
      elements.dailyTrendChart.innerHTML = "";
    }
    return;
  }

  if (elements.monthlyTrendPane) {
    elements.monthlyTrendPane.hidden = dailyOnly;
  }
  if (elements.weeklyTrendPane) {
    elements.weeklyTrendPane.hidden = dailyOnly || monthlyOnly;
  }
  if (elements.dailyTrendPane) {
    elements.dailyTrendPane.hidden = !dailyOnly;
  }

  if (dailyOnly) {
    if (elements.monthlyTrendChart) {
      elements.monthlyTrendChart.innerHTML = "";
    }
    if (elements.weeklyTrendChart) {
      elements.weeklyTrendChart.innerHTML = "";
    }
    renderDailyTrend(entries);
    return;
  }

  if (elements.dailyTrendChart) {
    elements.dailyTrendChart.innerHTML = "";
  }
  if (monthlyOnly && elements.weeklyTrendChart) {
    elements.weeklyTrendChart.innerHTML = "";
  }
  renderMonthlyTrend(entries);
  if (!monthlyOnly) {
    renderWeeklyTrend(entries);
  }
}

function renderDailyTrend(entries) {
  if (!elements.dailyTrendPane || !elements.dailyTrendChart) {
    return;
  }

  const rows = fillDaysInRange(buildDailyRows(entries), getDailyTrendRange(entries));
  renderTrendChart(elements.dailyTrendChart, rows, (row) => formatDayLabel(row.date), {
    desktopColumnWidth: TREND_DAILY_DESKTOP_COLUMN_WIDTH,
    mobileColumnWidth: TREND_DAILY_MOBILE_COLUMN_WIDTH,
  });
}

function renderTrendChart(chartElement, rows, getLabel, options = {}) {
  if (!chartElement) {
    return;
  }

  if (!rows.length) {
    chartElement.innerHTML = `<div class="empty-state">분석할 거래가 없습니다.</div>`;
    return;
  }

  const trendRows = rows.map((row, index) => ({
    label: getLabel(row),
    totalProfit: row.income - row.expense + row.benefit,
    isLatest: index === rows.length - 1,
  }));
  const metrics = buildTrendMetrics(trendRows.map((row) => row.totalProfit));
  const { guideScale, guideLines, zeroLine } = buildTrendGuideMarkup(metrics);
  const baselineWidth = Math.max((chartElement.clientWidth || 0) - 78, TREND_MOBILE_COLUMN_WIDTH);
  const desktopColumnWidth = Number(options.desktopColumnWidth) || TREND_DESKTOP_COLUMN_WIDTH;
  const mobileColumnWidth = Number(options.mobileColumnWidth) || TREND_MOBILE_COLUMN_WIDTH;
  const columnWidth = chartElement.clientWidth <= 720 ? mobileColumnWidth : desktopColumnWidth;
  const naturalWidth = trendRows.length * columnWidth + Math.max(0, trendRows.length - 1) * TREND_COLUMN_GAP;
  const gridWidth = Math.max(naturalWidth, baselineWidth);
  const trackWidth = trendRows.length
    ? (gridWidth - Math.max(0, trendRows.length - 1) * TREND_COLUMN_GAP) / trendRows.length
    : gridWidth;

  const points = trendRows.map((row, index) => {
    const x = trackWidth * index + TREND_COLUMN_GAP * index + trackWidth / 2;
    return {
      x,
      y: getTrendPointY(row.totalProfit, metrics),
    };
  });
  const linePath = buildTrendLinePath(points);

  const columns = trendRows
    .map((row, index) => {
      const totalProfitClass = row.totalProfit > 0 ? "positive" : row.totalProfit < 0 ? "negative" : "neutral";
      const barStyle = buildTrendBarStyle(row.totalProfit, metrics);
      const title = `총이익 ${formatKrw(row.totalProfit)}`;
      const pointY = points[index]?.y ?? metrics.zeroY;
      return `
        <article class="trend-column ${row.isLatest ? "is-latest" : ""}" title="${escapeAttribute(title)}">
          <div class="trend-bars">
            <div class="trend-bar-group">
              ${barStyle ? `<div class="trend-bar profit ${totalProfitClass}" style="${barStyle}"></div>` : ""}
              <div class="trend-point ${totalProfitClass}" style="top:${pointY.toFixed(1)}px"></div>
            </div>
          </div>
          <div class="trend-meta">
            <strong>${escapeHtml(row.label)}</strong>
            <span class="${totalProfitClass}">총이익 ${formatKrw(row.totalProfit)}</span>
          </div>
        </article>
      `;
    })
    .join("");

  chartElement.innerHTML = `
    <div class="trend-shell">
      <div class="trend-scale">
        <div class="trend-scale-inner">${guideScale}</div>
      </div>
      <div class="trend-grid-wrap" style="width:${gridWidth}px">
        <div class="trend-guide-lines">${guideLines}${zeroLine}</div>
        <svg class="trend-line-overlay" viewBox="0 0 ${gridWidth} ${TREND_PLOT_HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
          <path class="trend-line-path" d="${linePath}"></path>
        </svg>
        <div class="trend-grid" style="grid-template-columns:repeat(${trendRows.length}, minmax(0, 1fr)); gap:${TREND_COLUMN_GAP}px;">
          ${columns}
        </div>
      </div>
    </div>
  `;

  scrollTrendToLatest(chartElement);
}

function scrollTrendToLatest(chartElement) {
  requestAnimationFrame(() => {
    if (!chartElement) {
      return;
    }

    const latestColumn = chartElement.querySelector(".trend-column.is-latest");
    const scaleElement = chartElement.querySelector(".trend-scale");

    if (!latestColumn) {
      chartElement.scrollLeft = 0;
      return;
    }

    const chartClientWidth = chartElement.clientWidth;
    const scaleWidth = Math.max(0, Math.ceil(scaleElement?.getBoundingClientRect().width || 0));
    const latestColumnCenterOffset = latestColumn.offsetLeft + latestColumn.clientWidth / 2;
    const target = Math.round(scaleWidth + latestColumnCenterOffset - chartClientWidth / 2);
    const maxScrollLeft = Math.max(0, chartElement.scrollWidth - chartElement.clientWidth);
    chartElement.scrollLeft = Math.max(0, Math.min(target, maxScrollLeft));
    return;
  });
}

function buildTrendMetrics(values) {
  const minValue = Math.min(...values, 0);
  const maxValue = Math.max(...values, 0);
  const range = Math.max(maxValue - minValue, 1);
  const zeroY = getTrendRawY(0, { minValue, maxValue, range });
  return {
    minValue,
    maxValue,
    range,
    zeroY,
    zeroTopPercent: (zeroY / TREND_PLOT_HEIGHT) * 100,
  };
}

function buildTrendGuideMarkup(metrics) {
  const steps = Array.from({ length: TREND_GUIDE_COUNT }, (_, index) => {
    const ratio = TREND_GUIDE_COUNT === 1 ? 0 : index / (TREND_GUIDE_COUNT - 1);
    const rawValue = metrics.maxValue - metrics.range * ratio;
    const value = Math.abs(rawValue) < 1 ? 0 : Math.round(rawValue);
    return {
      value,
      top: ratio * 100,
    };
  });

  const guideScale = steps
    .map((step) => {
      const labelTop = Math.min(96, Math.max(4, step.top));
      return `<span class="trend-scale-label${step.value === 0 ? " is-zero" : ""}" style="top:${labelTop.toFixed(2)}%">${formatCompactKrw(step.value)}</span>`;
    })
    .join("");
  const guideLines = steps
    .map((step) => `<div class="trend-guide-line${step.value === 0 ? " is-zero" : ""}" style="top:${step.top.toFixed(2)}%"></div>`)
    .join("");
  const zeroLine = `<div class="trend-zero-line" style="top:${metrics.zeroTopPercent.toFixed(2)}%"></div>`;
  return { guideScale, guideLines, zeroLine };
}

function buildTrendLinePath(points) {
  if (!points.length) {
    return "";
  }

  return points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");
}

function buildTrendBarStyle(value, metrics) {
  if (!value) {
    return "";
  }

  const rawHeight = (Math.abs(value) / metrics.range) * TREND_PLOT_HEIGHT;
  const availableHeight = value > 0 ? metrics.zeroY : TREND_PLOT_HEIGHT - metrics.zeroY;
  const height = Math.min(availableHeight, Math.max(rawHeight, TREND_MIN_BAR_HEIGHT));
  const top = value > 0 ? metrics.zeroY - height : metrics.zeroY;
  return `top:${top.toFixed(1)}px;height:${height.toFixed(1)}px`;
}

function getTrendPointY(value, metrics) {
  const rawY = getTrendRawY(value, metrics);
  return Math.min(TREND_PLOT_HEIGHT - TREND_POINT_RADIUS, Math.max(TREND_POINT_RADIUS, rawY));
}

function getTrendRawY(value, metrics) {
  return ((metrics.maxValue - value) / metrics.range) * TREND_PLOT_HEIGHT;
}

function shouldShowDailyTrend() {
  return state.ui.activeRangePreset === "1m";
}

function buildDailyRows(entries) {
  const dailyMap = new Map();
  entries.forEach((entry) => {
    const date = normalizeText(getEntryReportingDate(entry));
    if (!date) {
      return;
    }
    if (!dailyMap.has(date)) {
      dailyMap.set(date, { date, income: 0, expense: 0, benefit: 0 });
    }
    const bucket = dailyMap.get(date);
    bucket.income += entry.incomeKrw;
    bucket.expense += entry.expenseKrw;
    bucket.benefit += entry.benefitKrw;
  });
  return [...dailyMap.values()].sort((left, right) => left.date.localeCompare(right.date));
}

function getDailyTrendRange(entries) {
  const datedEntries = entries
    .map((entry) => getEntryReportingDate(entry))
    .filter((date) => Boolean(normalizeText(date)))
    .sort();
  const latestEntryDate = datedEntries.length ? datedEntries.at(-1) : getTodayDateString();
  const startDate = state.filters.startDate || (datedEntries[0] ?? latestEntryDate);
  let endDate = state.filters.endDate || latestEntryDate;
  if (state.ui.activeRangePreset === "thisMonth") {
    endDate = [endDate, getTodayDateString()].sort()[0];
  }
  if (endDate < startDate) {
    endDate = startDate;
  }
  return { startDate, endDate };
}

function fillDaysInRange(rows, range) {
  if (!range?.startDate || !range?.endDate) {
    return rows;
  }

  const rowByDate = new Map(rows.map((row) => [row.date, row]));
  return enumerateDays(range.startDate, range.endDate).map((date) => {
    return rowByDate.get(date) || { date, income: 0, expense: 0, benefit: 0 };
  });
}

function enumerateDays(startDate, endDate) {
  const result = [];
  const cursor = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);

  while (cursor <= end) {
    result.push(`${cursor.getFullYear()}-${`${cursor.getMonth() + 1}`.padStart(2, "0")}-${`${cursor.getDate()}`.padStart(2, "0")}`);
    cursor.setDate(cursor.getDate() + 1);
  }

  return result;
}

function formatDayLabel(dateString) {
  if (!dateString || dateString.length < 10) {
    return "";
  }
  return `${dateString.slice(5, 7)}/${dateString.slice(8, 10)}`;
}

function renderPaymentMethodBreakdown(entries) {
  if (!elements.paymentMethodBreakdown) {
    return;
  }

  const expenseByMethod = aggregateByKey(entries, "paymentMethod", (entry) => entry.expenseKrw);
  renderRanking(elements.paymentMethodBreakdown, expenseByMethod, "결제 방법 기록이 없습니다.");
}

function renderVendorBreakdown(entries) {
  if (!elements.vendorBreakdown) {
    return;
  }

  const expenseByVendor = aggregateByKey(entries, "requester", (entry) => entry.expenseKrw);
  renderRanking(elements.vendorBreakdown, expenseByVendor, "요청자 지출 기록이 없습니다.");
}

function renderLedgerContribution(entries) {
  if (!elements.ledgerContributionChart) {
    return;
  }

  const grouped = new Map();
  entries.forEach((entry) => {
    const ledgerName = normalizeText(entry._ledgerName) || "이름 없는 장부";
    const totalProfit = entry.incomeKrw - entry.expenseKrw + entry.benefitKrw;
    if (!grouped.has(ledgerName)) {
      grouped.set(ledgerName, 0);
    }
    grouped.set(ledgerName, grouped.get(ledgerName) + totalProfit);
  });

  const rows = [...grouped.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((left, right) => Math.abs(right.value) - Math.abs(left.value));

  if (!rows.length) {
    elements.ledgerContributionChart.innerHTML = `<div class="empty-state">표시할 장부 기여도가 없습니다.</div>`;
    return;
  }

  const maxAbs = Math.max(...rows.map((row) => Math.abs(row.value)), 1);
  elements.ledgerContributionChart.innerHTML = rows
    .map((row) => {
      const width = Math.max((Math.abs(row.value) / maxAbs) * 100, 8);
      const klass = row.value >= 0 ? "positive" : "negative";
      return `
        <div class="contribution-row">
          <div class="contribution-label">${escapeHtml(row.label)}</div>
          <div class="contribution-track">
            <div class="contribution-fill ${klass}" style="width:${width}%"></div>
          </div>
          <strong class="contribution-value ${klass}">${formatKrw(row.value)}</strong>
        </div>
      `;
    })
    .join("");
}

function renderCashflowRiver(entries) {
  if (!elements.cashflowRiverChart) {
    return;
  }

  const rows = fillMonthsUntilCurrent(buildMonthlyRows(entries));
  if (!rows.length) {
    elements.cashflowRiverChart.innerHTML = `<div class="empty-state">누적 흐름을 계산할 거래가 없습니다.</div>`;
    return;
  }

  let cumulative = 0;
  const points = rows.map((row) => {
    const totalProfit = row.income - row.expense + row.benefit;
    cumulative += totalProfit;
    return {
      month: row.month,
      cumulative,
      net: totalProfit,
    };
  });

  const minValue = Math.min(...points.map((point) => point.cumulative), 0);
  const maxValue = Math.max(...points.map((point) => point.cumulative), 0);
  const maxAbs = Math.max(Math.abs(minValue), Math.abs(maxValue), 1);
  const containerWidth = Math.max((elements.cashflowRiverChart?.clientWidth || 0) - 20, 620);
  const chartWidth = Math.max(points.length * 92, containerWidth);

  const columns = points
    .map(
      (point) => `
        <article class="river-col" title="${escapeAttribute(`${point.month} · 누적 ${formatKrw(point.cumulative)}`)}">
          <div class="river-col-track">
            <div class="river-col-fill ${point.cumulative >= 0 ? "positive" : "negative"}" style="height:${Math.max((Math.abs(point.cumulative) / maxAbs) * 100, 2)}%"></div>
          </div>
          <span class="river-col-month">${escapeHtml(point.month.slice(2).replace("-", "."))}</span>
          <strong class="river-col-value">${formatCompactKrw(point.cumulative)}</strong>
        </article>
      `
    )
    .join("");

  elements.cashflowRiverChart.innerHTML = `
    <div class="river-scroll" style="width:${chartWidth}px">
      <div class="river-col-grid" style="grid-template-columns:repeat(${points.length}, minmax(84px, 1fr));">
        ${columns}
      </div>
    </div>
  `;
}

function renderWeekdayHeat(entries) {
  if (!elements.weekdayHeatChart) {
    return;
  }

  if (!entries.length) {
    elements.weekdayHeatChart.innerHTML = `<div class="empty-state">요일 흐름을 계산할 거래가 없습니다.</div>`;
    return;
  }

  const incomeByDay = Array(7).fill(0);
  const expenseByDay = Array(7).fill(0);

  entries.forEach((entry) => {
    const reportingDate = getEntryReportingDate(entry);
    if (!reportingDate) {
      return;
    }
    const weekday = new Date(`${reportingDate}T00:00:00`).getDay();
    incomeByDay[weekday] += entry.incomeKrw;
    expenseByDay[weekday] += entry.expenseKrw;
  });

  const maxIncome = Math.max(...incomeByDay, 1);
  const maxExpense = Math.max(...expenseByDay, 1);

  const incomeCells = weekdayLabels
    .map((label, index) => {
      const ratio = incomeByDay[index] / maxIncome;
      return renderWeekdayCell(label, incomeByDay[index], ratio, "income");
    })
    .join("");

  const expenseCells = weekdayLabels
    .map((label, index) => {
      const ratio = expenseByDay[index] / maxExpense;
      return renderWeekdayCell(label, expenseByDay[index], ratio, "expense");
    })
    .join("");

  elements.weekdayHeatChart.innerHTML = `
    <div class="weekday-row-title">수입 집중도</div>
    <div class="weekday-grid">${incomeCells}</div>
    <div class="weekday-row-title">지출 집중도</div>
    <div class="weekday-grid">${expenseCells}</div>
  `;
}

function renderWeekdayCell(label, value, ratio, type) {
  const opacity = 0.16 + Math.min(Math.max(ratio, 0), 1) * 0.84;
  return `
    <article class="weekday-cell ${type}" style="--cell-opacity:${opacity.toFixed(3)}" title="${escapeAttribute(`${label}요일 · ${formatKrw(value)}`)}">
      <span>${label}</span>
      <strong>${formatKrw(value)}</strong>
    </article>
  `;
}

function renderImpactRadar(entries) {
  if (!elements.impactRadarList) {
    return;
  }

  const rows = [...entries]
    .map((entry) => {
      const impact = entry.incomeKrw + entry.expenseKrw + Math.abs(entry.benefitKrw);
      const totalProfit = entry.incomeKrw - entry.expenseKrw + entry.benefitKrw;
      return { entry, impact, totalProfit };
    })
    .filter((row) => row.impact > 0)
    .sort((left, right) => right.impact - left.impact)
    .slice(0, 5);

  if (!rows.length) {
    elements.impactRadarList.innerHTML = `<div class="empty-state">고액 거래가 없습니다.</div>`;
    return;
  }

  elements.impactRadarList.innerHTML = rows
    .map((row) => {
      const totalProfitClass = row.totalProfit >= 0 ? "positive" : "negative";
      const label = normalizeText(row.entry.description) || normalizeText(row.entry.vendor) || "거래";
      return `
        <article class="impact-item">
          <div>
            <strong>${escapeHtml(label)}</strong>
            <p class="muted">${escapeHtml(row.entry.date || "날짜 없음")} · ${escapeHtml(row.entry._ledgerName || "-")} · ${escapeHtml(row.entry.requester || "(요청자 미입력)")}</p>
          </div>
          <div class="impact-values">
            <span>규모 ${formatKrw(row.impact)}</span>
            <strong class="${totalProfitClass}">총이익 ${formatKrw(row.totalProfit)}</strong>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderMethodRequesterMatrix(entries) {
  if (!elements.methodRequesterMatrix) {
    return;
  }

  const methods = aggregateByKey(entries, "paymentMethod", (entry) => entry.expenseKrw)
    .slice(0, 6)
    .map((item) => item.label);
  const requesters = aggregateByKey(entries, "requester", (entry) => entry.expenseKrw)
    .slice(0, 6)
    .map((item) => item.label);

  if (!methods.length || !requesters.length) {
    elements.methodRequesterMatrix.innerHTML = `<div class="empty-state">히트맵을 만들 데이터가 부족합니다.</div>`;
    return;
  }

  const valueByPair = new Map();
  entries.forEach((entry) => {
    const method = normalizeText(entry.paymentMethod) || "(미입력)";
    const requester = normalizeText(entry.requester) || "(미입력)";
    if (!methods.includes(method) || !requesters.includes(requester)) {
      return;
    }
    const key = `${method}__${requester}`;
    valueByPair.set(key, (valueByPair.get(key) || 0) + Number(entry.expenseKrw || 0));
  });

  const allValues = [...valueByPair.values()];
  const maxValue = Math.max(...allValues, 1);
  const gridTemplate = `180px repeat(${requesters.length}, minmax(84px, 1fr))`;

  const header = [`<div class="matrix-corner">결제\n요청자</div>`]
    .concat(requesters.map((requester) => `<div class="matrix-col-header">${escapeHtml(requester)}</div>`))
    .join("");

  const rows = methods
    .map((method) => {
      const cells = requesters
        .map((requester) => {
          const key = `${method}__${requester}`;
          const value = valueByPair.get(key) || 0;
          const ratio = value / maxValue;
          const alpha = value ? (0.14 + ratio * 0.86).toFixed(3) : "0.06";
          return `
            <div class="matrix-cell" style="--matrix-alpha:${alpha}" title="${escapeAttribute(`${method} · ${requester} · ${formatKrw(value)}`)}">
              <span>${formatCompactKrw(value)}</span>
            </div>
          `;
        })
        .join("");
      return `
        <div class="matrix-row-header">${escapeHtml(method)}</div>
        ${cells}
      `;
    })
    .join("");

  elements.methodRequesterMatrix.innerHTML = `
    <div class="matrix-wrap" style="grid-template-columns:${gridTemplate}">
      ${header}
      ${rows}
    </div>
  `;
}

function renderSnapshot(entries) {
  if (!elements.foreignCount || !elements.foreignSummary || !elements.topVendor || !elements.topVendorAmount || !elements.topPayment || !elements.topPaymentAmount || !elements.requesterBreakdown) {
    return;
  }

  const foreignEntries = entries.filter((entry) => entry.hasForeignCurrency);
  elements.foreignCount.textContent = `${foreignEntries.length}건`;
  elements.foreignSummary.textContent = summarizeForeignCurrencies(foreignEntries);

  const topVendor = aggregateByKey(entries, "requester", (entry) => entry.expenseKrw)[0];
  elements.topVendor.textContent = topVendor?.label || "-";
  elements.topVendorAmount.textContent = topVendor ? formatKrw(topVendor.value) : "₩0";

  const topPayment = aggregateByKey(entries, "paymentMethod", (entry) => entry.expenseKrw)[0];
  elements.topPayment.textContent = topPayment?.label || "-";
  elements.topPaymentAmount.textContent = topPayment ? formatKrw(topPayment.value) : "₩0";

  const requesterNet = aggregateByKey(
    entries,
    "requester",
    (entry) => entry.expenseKrw - entry.incomeKrw - entry.benefitKrw
  ).slice(0, 5);

  elements.requesterBreakdown.innerHTML = requesterNet.length
    ? requesterNet
        .map(
          (item) => `
            <div class="mini-ranking-row">
              <span>${escapeHtml(item.label)}</span>
              <strong>${formatKrw(item.value)}</strong>
            </div>
          `
        )
        .join("")
    : `<p class="muted">요청자별 비교 데이터가 없습니다.</p>`;
}

function renderDescriptionSummary(entries) {
  if (!elements.descriptionSummary) {
    return;
  }

  if (!entries.length) {
    elements.descriptionSummary.innerHTML = `<div class="empty-state">표시할 내역 데이터가 없습니다.</div>`;
    return;
  }

  const grouped = new Map();
  entries.forEach((entry) => {
    const label = normalizeText(entry.description) || "(내역 미입력)";
    const current = grouped.get(label) || {
      label,
      count: 0,
      income: 0,
      expense: 0,
      benefit: 0,
    };
    current.count += 1;
    current.income += Number(entry.incomeKrw || 0);
    current.expense += Number(entry.expenseKrw || 0);
    current.benefit += Number(entry.benefitKrw || 0);
    grouped.set(label, current);
  });

  const sortedRows = sortDescriptionRows([...grouped.values()]);
  const maxVolume = Math.max(...sortedRows.map((row) => row.income + row.expense), 1);
  const rows = sortedRows.slice(0, 30).map((row) => {
    const net = row.income - row.expense + row.benefit;
    const netClass = net >= 0 ? "positive" : "negative";
    const netLabel = net >= 0 ? "총이익" : "총손익";
    const totalValue = row.income + row.expense;
    return `
      <article class="description-summary-item">
        <div class="description-summary-left">
          <strong>${escapeHtml(row.label)}</strong>
          <span class="muted">${row.count}건</span>
        </div>
        <div class="description-summary-values">
          <span>수입 ${formatKrw(row.income)}</span>
          <span>지출 ${formatKrw(row.expense)}</span>
          <strong class="${netClass}">${netLabel} ${formatKrw(net)}</strong>
        </div>
        <div class="ranking-track">
          <div class="ranking-fill ${netClass}" style="width:${Math.max((totalValue / maxVolume) * 100, 6)}%"></div>
        </div>
      </article>
    `;
  }).join("");

  elements.descriptionSummary.innerHTML = rows || `<div class="empty-state">내역 기준 집계 데이터가 없습니다.</div>`;
}

function sortDescriptionRows(rows) {
  const sort = state.ui.descriptionSort || { key: "description", direction: "asc" };
  const direction = sort.direction === "desc" ? -1 : 1;
  if (sort.key === "count") {
    return [...rows].sort((left, right) => (right.count - left.count) * direction || left.label.localeCompare(right.label, "ko"));
  }
  if (sort.key === "amount") {
    return [...rows].sort((left, right) => {
      const leftValue = left.income + left.expense;
      const rightValue = right.income + right.expense;
      return (rightValue - leftValue) * direction || left.label.localeCompare(right.label, "ko");
    });
  }
  return [...rows].sort((left, right) => {
    const compare = left.label.localeCompare(right.label, "ko");
    return compare * direction;
  });
}

function parseDescriptionSort(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const key = `${raw.key || "description"}`.trim();
  const direction = `${raw.direction || "asc"}`.trim().toLowerCase();
  if (!["description", "amount", "count"].includes(key)) {
    return null;
  }
  const sortValue = `${key}-${direction === "desc" ? "desc" : "asc"}`;
  if (!DESCRIPTION_SORT_OPTIONS.has(sortValue)) {
    return null;
  }
  return {
    key,
    direction: direction === "desc" ? "desc" : "asc",
  };
}

function renderRanking(container, items, emptyMessage) {
  if (!container) {
    return;
  }

  const topItems = items.slice(0, 6);
  if (!topItems.length) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(emptyMessage)}</div>`;
    return;
  }

  const maxValue = Math.max(...topItems.map((item) => item.value), 1);
  container.innerHTML = topItems
    .map(
      (item) => `
        <div class="ranking-row">
          <div class="ranking-label-row">
            <span>${escapeHtml(item.label)}</span>
            <strong>${formatKrw(item.value)}</strong>
          </div>
          <div class="ranking-track">
            <div class="ranking-fill" style="width:${Math.max((item.value / maxValue) * 100, 6)}%"></div>
          </div>
        </div>
      `
    )
    .join("");
}

function applyRangePreset(preset) {
  const visibleEntries = getVisibleEntriesByLedgerFilter().filter((entry) => Boolean(getEntryReportingDate(entry)));
  const latestDate = visibleEntries.length
    ? visibleEntries.map((entry) => getEntryReportingDate(entry)).sort().at(-1)
    : getTodayDateString();

  const now = new Date(`${getTodayDateString()}T00:00:00`);
  const thisMonthStart = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, "0")}-01`;
  const thisMonthEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const thisMonthEnd = `${thisMonthEndDate.getFullYear()}-${`${thisMonthEndDate.getMonth() + 1}`.padStart(2, "0")}-${`${thisMonthEndDate.getDate()}`.padStart(2, "0")}`;

  if (preset === "all") {
    state.filters.startDate = "";
    state.filters.endDate = "";
    state.ui.activeRangePreset = "all";
    render();
    return;
  }

  let start = latestDate;
  let end = latestDate;

  if (preset === "1m") {
    start = shiftDate(latestDate, -29);
  } else if (preset === "3m") {
    start = shiftDate(latestDate, -89);
  } else if (preset === "6m") {
    start = shiftDate(latestDate, -179);
  } else if (preset === "thisMonth") {
    start = thisMonthStart;
    end = thisMonthEnd;
  } else if (preset === "ytd") {
    start = `${latestDate.slice(0, 4)}-01-01`;
  }

  state.filters.startDate = start;
  state.filters.endDate = end;
  state.ui.activeRangePreset = preset;
  render();
}

function clearFilters() {
  state.filters.startDate = "";
  state.filters.endDate = "";
  state.filters.paymentMethod = "";
  state.filters.description = "";
  state.filters.searchText = "";
  state.ui.activeRangePreset = "all";
  if (elements.descriptionText) {
    elements.descriptionText.value = "";
  }
  render();
}

function getFilteredEntries() {
  const entries = getVisibleEntriesByLedgerFilter();
  return entries.filter((entry) => {
    const reportingDate = getEntryReportingDate(entry);
    if (state.filters.startDate && reportingDate < state.filters.startDate) return false;
    if (state.filters.endDate && reportingDate > state.filters.endDate) return false;
    if (state.filters.paymentMethod && entry.paymentMethod !== state.filters.paymentMethod) return false;
    if (state.filters.description) {
      const target = normalizeText(entry.description || "");
      if (target.toLowerCase() !== state.filters.description.toLowerCase()) {
        return false;
      }
    }
    if (state.filters.searchText) {
      const haystack = [entry.paymentMethod, entry.vendor, entry.requester, entry.description, entry.note]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(state.filters.searchText.toLowerCase())) {
        return false;
      }
    }
    return true;
  });
}

function getVisibleEntriesByLedgerFilter() {
  const ledgers = state.filters.ledgerId === ALL_LEDGERS_VALUE
    ? state.data.ledgers || []
    : (state.data.ledgers || []).filter((ledger) => ledger.id === state.filters.ledgerId);
  return ledgers.flatMap((ledger) => (ledger.entries || []).map((entry) => ({ ...entry, _ledgerName: ledger.name })));
}

function getComparisonPayload() {
  const range = resolveCurrentRange();
  if (!range) {
    return null;
  }

  const periodLength = dateDistance(range.start, range.end) + 1;
  if (!Number.isFinite(periodLength) || periodLength <= 0) {
    return null;
  }

  const previousEnd = shiftDate(range.start, -1);
  const previousStart = shiftDate(previousEnd, -(periodLength - 1));
  const sourceEntries = getVisibleEntriesByLedgerFilter();
  const previousEntries = sourceEntries.filter((entry) => {
    if (!matchesNonDateFilters(entry)) {
      return false;
    }
    const reportingDate = getEntryReportingDate(entry);
    return reportingDate >= previousStart && reportingDate <= previousEnd;
  });

  const previousTotals = previousEntries.reduce(
    (acc, entry) => {
      acc.income += entry.incomeKrw;
      acc.expense += entry.expenseKrw;
      acc.benefit += entry.benefitKrw;
      return acc;
    },
    { income: 0, expense: 0, benefit: 0 }
  );

  return {
    previousEntries,
    previousTotals,
    previousLabel: `${previousStart} ~ ${previousEnd}`,
  };
}

function resolveCurrentRange() {
  const visibleEntries = getVisibleEntriesByLedgerFilter().filter((entry) => Boolean(getEntryReportingDate(entry)));
  if (!visibleEntries.length) {
    return null;
  }

  let start = state.filters.startDate;
  let end = state.filters.endDate;

  const sortedDates = visibleEntries.map((entry) => getEntryReportingDate(entry)).sort();
  const minDate = sortedDates[0];
  const maxDate = sortedDates[sortedDates.length - 1];

  if (!start && !end) {
    start = minDate;
    end = maxDate;
  } else if (start && !end) {
    end = maxDate;
  } else if (!start && end) {
    start = minDate;
  }

  start = start < minDate ? minDate : start;
  end = end > maxDate ? maxDate : end;

  if (start > end) {
    return null;
  }

  return { start, end };
}

function matchesNonDateFilters(entry) {
  if (state.filters.paymentMethod && entry.paymentMethod !== state.filters.paymentMethod) return false;
  if (state.filters.description) {
    const target = normalizeText(entry.description || "");
    if (target.toLowerCase() !== state.filters.description.toLowerCase()) {
      return false;
    }
  }
  if (state.filters.searchText) {
    const haystack = [entry.paymentMethod, entry.vendor, entry.requester, entry.description, entry.note]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(state.filters.searchText.toLowerCase())) {
      return false;
    }
  }
  return true;
}

function aggregateByKey(entries, key, valueSelector) {
  const map = new Map();
  entries.forEach((entry) => {
    const label = normalizeText(entry[key]) || "(미입력)";
    const value = Number(valueSelector(entry) || 0);
    if (!value) {
      return;
    }
    map.set(label, (map.get(label) || 0) + value);
  });

  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, "ko"));
}

function collectDistinctValues(key, entries) {
  const set = new Set();
  (entries || []).forEach((entry) => {
    const value = normalizeText(entry[key]);
    if (value) {
      set.add(value);
    }
  });
  return [...set].sort((left, right) => left.localeCompare(right, "ko"));
}

function summarizeForeignCurrencies(entries) {
  if (!entries.length) {
    return "외화 기록 없음";
  }
  const rows = new Map();
  entries.forEach((entry) => {
    const code = normalizeText(entry.foreignCurrency) || "기타";
    const current = rows.get(code) || { count: 0, income: 0, expense: 0, benefit: 0 };
    current.count += 1;
    current.income += Number(entry.incomeForeign || 0);
    current.expense += Number(entry.expenseForeign || 0);
    current.benefit += Number(entry.benefitForeign || 0);
    rows.set(code, current);
  });

  return [...rows.entries()]
    .map(([code, total]) => {
      const detail = [
        total.income ? `${formatForeign(total.income)}` : null,
        total.expense ? `${formatForeign(total.expense)}` : null,
        total.benefit ? `${formatForeign(total.benefit)}` : null,
      ]
        .filter(Boolean)
        .join(" / ");
      const activity = Math.abs(total.income) + Math.abs(total.expense) + Math.abs(total.benefit);
      return { code, count: total.count, detail, activity };
    })
    .sort((left, right) => right.activity - left.activity || left.code.localeCompare(right.code, "ko"))
    .map((item) => `${item.code} ${item.count}건${item.detail ? ` (${item.detail})` : ""}`)
    .join(" · ");
}

function buildMonthlyRows(entries) {
  const monthlyMap = new Map();
  entries.forEach((entry) => {
    const monthKey = getEntryReportingMonth(entry);
    if (!monthKey) {
      return;
    }
    if (!monthlyMap.has(monthKey)) {
      monthlyMap.set(monthKey, { month: monthKey, income: 0, expense: 0, benefit: 0 });
    }
    const bucket = monthlyMap.get(monthKey);
    bucket.income += entry.incomeKrw;
    bucket.expense += entry.expenseKrw;
    bucket.benefit += entry.benefitKrw;
  });
  return [...monthlyMap.values()].sort((left, right) => left.month.localeCompare(right.month));
}

function fillMonthsUntilCurrent(rows) {
  if (!rows.length) {
    return rows;
  }

  const rowByMonth = new Map(rows.map((row) => [row.month, row]));
  const startMonth = rows[0].month;
  const lastDataMonth = rows[rows.length - 1].month;
  const currentMonth = getTodayDateString().slice(0, 7);
  const endMonth = currentMonth > lastDataMonth ? currentMonth : lastDataMonth;

  return enumerateMonths(startMonth, endMonth).map((month) => {
    return rowByMonth.get(month) || { month, income: 0, expense: 0, benefit: 0 };
  });
}

function buildWeeklyRows(entries) {
  const weeklyMap = new Map();
  entries.forEach((entry) => {
    const weekStart = getWeekStart(getEntryReportingDate(entry));
    if (!weekStart) {
      return;
    }
    if (!weeklyMap.has(weekStart)) {
      weeklyMap.set(weekStart, {
        weekStart,
        weekLabel: formatWeekLabel(weekStart),
        income: 0,
        expense: 0,
        benefit: 0,
      });
    }
    const bucket = weeklyMap.get(weekStart);
    bucket.income += entry.incomeKrw;
    bucket.expense += entry.expenseKrw;
    bucket.benefit += entry.benefitKrw;
  });
  return [...weeklyMap.values()].sort((left, right) => left.weekStart.localeCompare(right.weekStart));
}

function fillWeeksUntilCurrent(rows) {
  if (!rows.length) {
    return rows;
  }

  const rowByWeek = new Map(rows.map((row) => [row.weekStart, row]));
  const startWeek = rows[0].weekStart;
  const lastDataWeek = rows[rows.length - 1].weekStart;
  const currentWeek = getWeekStart(getTodayDateString());
  const endWeek = currentWeek > lastDataWeek ? currentWeek : lastDataWeek;

  return enumerateWeeks(startWeek, endWeek).map((weekStart) => {
    return rowByWeek.get(weekStart) || { weekStart, weekLabel: formatWeekLabel(weekStart), income: 0, expense: 0, benefit: 0 };
  });
}

function enumerateMonths(startMonth, endMonth) {
  const result = [];
  const cursor = new Date(`${startMonth}-01T00:00:00`);
  const end = new Date(`${endMonth}-01T00:00:00`);

  while (cursor <= end) {
    const monthKey = `${cursor.getFullYear()}-${`${cursor.getMonth() + 1}`.padStart(2, "0")}`;
    result.push(monthKey);
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return result;
}

function getWeekStart(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const offset = date.getDay() === 0 ? -6 : 1 - date.getDay();
  const weekStart = new Date(date);
  weekStart.setDate(weekStart.getDate() + offset);
  return `${weekStart.getFullYear()}-${`${weekStart.getMonth() + 1}`.padStart(2, "0")}-${`${weekStart.getDate()}`.padStart(2, "0")}`;
}

function formatWeekLabel(weekStart) {
  const date = new Date(`${weekStart}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return `${weekStart.slice(5, 7)}/${weekStart.slice(8, 10)}`;
}

function enumerateWeeks(startWeek, endWeek) {
  const result = [];
  const cursor = new Date(`${startWeek}T00:00:00`);
  const end = new Date(`${endWeek}T00:00:00`);

  while (cursor <= end) {
    result.push(`${cursor.getFullYear()}-${`${cursor.getMonth() + 1}`.padStart(2, "0")}-${`${cursor.getDate()}`.padStart(2, "0")}`);
    cursor.setDate(cursor.getDate() + 7);
  }

  return result;
}

function shiftDate(dateString, days) {
  const date = new Date(`${dateString}T00:00:00`);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, "0")}-${`${date.getDate()}`.padStart(2, "0")}`;
}

function dateDistance(fromDate, toDate) {
  const from = new Date(`${fromDate}T00:00:00`).getTime();
  const to = new Date(`${toDate}T00:00:00`).getTime();
  return Math.floor((to - from) / (24 * 60 * 60 * 1000));
}

function getTodayDateString() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60 * 1000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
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

function normalizeData() {
  state.data = normalizeWorkspace(state.data);
}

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

function getDefaultData() {
  return {
    version: 2,
    activeLedgerId: ALL_LEDGERS_VALUE,
    ledgers: [getDefaultLedger("기본 장부")],
  };
}

function getDefaultLedger(name) {
  return {
    id: generateUuid(),
    name,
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
    return {
      version: 2,
      activeLedgerId: ALL_LEDGERS_VALUE,
      ledgers: rawData.ledgers.map((ledger, index) => normalizeLedger(ledger, ledger.name || `장부 ${index + 1}`)),
    };
  }

  if (Array.isArray(rawData?.entries)) {
    return {
      version: 2,
      activeLedgerId: ALL_LEDGERS_VALUE,
      ledgers: [normalizeLedger(rawData, rawData?.name || "기본 장부")],
    };
  }

  return getDefaultData();
}

function normalizeLedger(rawLedger, fallbackName) {
  return {
    id: rawLedger?.id || generateUuid(),
    name: normalizeText(rawLedger?.name) || fallbackName,
    entries: (rawLedger?.entries || []).map((entry) => normalizeEntry(entry)),
    meta: rawLedger?.meta || {},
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

function formatKrw(value) {
  return `₩${currencyFormatter.format(Number(value || 0))}`;
}

function formatCompactKrw(value) {
  const numeric = Number(value || 0);
  if (Math.abs(numeric) >= 100000000) {
    return `${(numeric / 100000000).toFixed(1)}억`;
  }
  if (Math.abs(numeric) >= 10000) {
    return `${(numeric / 10000).toFixed(0)}만`;
  }
  return formatKrw(numeric);
}

function formatForeign(value) {
  return Number(value || 0).toLocaleString("ko-KR", { maximumFractionDigits: 2 });
}

function normalizeText(value) {
  return `${value ?? ""}`.trim();
}

function normalizeMonth(value) {
  const normalized = normalizeText(value);
  return /^\d{4}-\d{2}$/.test(normalized) ? normalized : "";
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
