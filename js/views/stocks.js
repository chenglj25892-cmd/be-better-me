import { store, calcStockMetrics } from '../store.js';

let selectedStockId = null;
let tradeFilter = 'all'; // 'all' | 'buy' | 'sell'

function fmtMoney(num, showSign = false) {
  if (num === null || num === undefined || Number.isNaN(num)) return '--';
  const sign = showSign ? (num > 0 ? '+' : num < 0 ? '-' : '') : num < 0 ? '-' : '';
  return `${sign}¥${Math.abs(num).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtPrice(num) {
  if (num === null || num === undefined || Number.isNaN(num) || num === 0) return '--';
  // 股票常用2-3位小数，ETF常用3位
  const abs = Math.abs(num);
  const digits = abs < 5 ? 3 : 2;
  return num.toFixed(digits);
}

function fmtPct(num) {
  if (num === null || num === undefined || Number.isNaN(num)) return '--';
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

function pnlClass(num) {
  if (num > 0.004) return 'pnl-up';
  if (num < -0.004) return 'pnl-down';
  return 'pnl-flat';
}

export function renderStocksView(container, ctx) {
  if (selectedStockId) {
    const stock = store.state.stocks.find((s) => s.id === selectedStockId);
    if (stock) {
      renderStockDetail(container, stock, ctx);
      return;
    }
    selectedStockId = null;
  }
  renderStockList(container, ctx);
}

function renderStockList(container, ctx) {
  const { esc, openStockModal, toast } = ctx;
  const stocks = store.state.stocks;
  const scheme = store.state.settings.colorScheme;

  let grandTotalPnl = 0;
  let grandRealizedPnl = 0;
  let totalBuyAll = 0;
  let holdingStocksCount = 0;

  const enriched = stocks.map((s) => {
    const m = calcStockMetrics(s);
    grandTotalPnl += m.totalPnl;
    grandRealizedPnl += m.realizedPnl;
    totalBuyAll += m.totalBuyCost;
    if (m.holdingQty !== 0) holdingStocksCount++;
    return { stock: s, metrics: m };
  });

  const grandRate = totalBuyAll > 0 ? (grandTotalPnl / totalBuyAll) * 100 : 0;

  container.innerHTML = `
    <div class="page-header">
      <h1 class="page-title">日进斗金</h1>
      <div style="display:flex;gap:6px;align-items:center;">
        <button class="btn-pill-subtle" id="btn-toggle-scheme">${scheme === 'cn' ? '红涨绿跌' : '绿涨红跌'}</button>
        <button class="btn-pill" id="btn-add-stock">+ 添加股票</button>
      </div>
    </div>

    <!-- 总盈亏概览 -->
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div class="metric-label">总核算盈亏（已实现 + 已填现价浮动）</div>
          <div class="metric-val ${pnlClass(grandTotalPnl)}" style="font-size:26px;margin-top:4px;">
            ${fmtMoney(grandTotalPnl, true)}
          </div>
        </div>
        <span class="tag-chip ${pnlClass(grandRate)}" style="font-size:12px;">${fmtPct(grandRate)}</span>
      </div>
      <div class="summary-grid-3">
        <div class="metric-box">
          <div class="metric-label">累计已实现/做T</div>
          <div class="metric-val sm ${pnlClass(grandRealizedPnl)}">${fmtMoney(grandRealizedPnl, true)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">跟踪股票</div>
          <div class="metric-val sm">${stocks.length} 只</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">当前持仓中</div>
          <div class="metric-val sm">${holdingStocksCount} 只</div>
        </div>
      </div>
    </div>

    <div class="section-head">
      <span class="section-title">股票列表（点开记录多笔买卖与做T）</span>
      <span class="section-count">${stocks.length} 只</span>
    </div>

    ${
      enriched.length > 0
        ? enriched
            .map(({ stock, metrics: m }) => {
              const displayPnl = m.hasCurrentPrice || m.isCleared ? m.totalPnl : m.realizedPnl;
              const displayLabel = m.isCleared
                ? '已清仓净盈亏'
                : m.hasCurrentPrice
                ? '综合总盈亏'
                : '已卖出/做T盈亏';
              const displayRate = m.hasCurrentPrice || m.isCleared ? m.totalRate : m.realizedRate;

              return `
                <div class="stock-card" data-open-stock="${stock.id}">
                  <div class="stock-card-top">
                    <div>
                      <span class="stock-name">${esc(stock.name)}</span>
                      ${stock.code ? `<span class="stock-code">${esc(stock.code)}</span>` : ''}
                      <div style="margin-top:4px;display:flex;gap:6px;flex-wrap:wrap;">
                        <span class="tag-chip">${m.holdingQty === 0 ? (m.totalBuyQty > 0 ? '已清仓' : '未建仓') : `持仓 ${m.holdingQty} 股`}</span>
                        <span class="tag-chip">买 ${m.buyCount} 笔 · 卖 ${m.sellCount} 笔</span>
                      </div>
                    </div>
                    <div class="stock-pnl-big">
                      <div class="stock-pnl-num ${pnlClass(displayPnl)}">${fmtMoney(displayPnl, true)}</div>
                      <div class="stock-pnl-sub">${displayLabel} · <span class="${pnlClass(displayRate)}">${fmtPct(displayRate)}</span></div>
                    </div>
                  </div>
                  <div class="stock-card-stats">
                    <span>买均 ${fmtPrice(m.avgBuyPrice)}</span>
                    <span>卖均 ${fmtPrice(m.avgSellPrice)}</span>
                    ${m.dilutedCost !== null ? `<span>摊薄成本 <strong style="color:var(--text)">${fmtPrice(m.dilutedCost)}</strong></span>` : ''}
                    ${m.hasCurrentPrice ? `<span>现价 ${fmtPrice(m.currentPrice)}</span>` : ''}
                  </div>
                </div>
              `;
            })
            .join('')
        : `<div class="empty-state">
            📈 还没有记录股票<br/>
            点击右上角「+ 添加股票」，在每只股票下自由添加多笔买入/卖出记录，自动核算做T盈亏与摊薄成本。
          </div>`
    }
  `;

  container.querySelector('#btn-add-stock')?.addEventListener('click', () => openStockModal());
  container.querySelector('#btn-toggle-scheme')?.addEventListener('click', () => {
    const next = scheme === 'cn' ? 'us' : 'cn';
    store.setColorScheme(next);
    toast(next === 'cn' ? '已切换为红涨绿跌' : '已切换为绿涨红跌');
  });

  container.querySelectorAll('[data-open-stock]').forEach((card) => {
    card.addEventListener('click', () => {
      selectedStockId = card.dataset.openStock;
      tradeFilter = 'all';
      renderStocksView(container, ctx);
    });
  });
}

function renderStockDetail(container, stock, ctx) {
  const { esc, openStockModal, openTradeModal, toast } = ctx;
  const m = calcStockMetrics(stock);

  const trades = [...(stock.trades || [])].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  const filteredTrades = trades.filter((t) => (tradeFilter === 'all' ? true : t.type === tradeFilter));

  const mainPnl = m.hasCurrentPrice || m.isCleared ? m.totalPnl : m.realizedPnl;
  const mainPnlTitle = m.isCleared
    ? '最终清仓净盈亏'
    : m.hasCurrentPrice
    ? '综合总盈亏（已实现 + 持仓浮动）'
    : '已实现 / 做T 盈亏（填入现价可看总盈亏）';
  const mainRate = m.hasCurrentPrice || m.isCleared ? m.totalRate : m.realizedRate;

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
      <button class="back-btn" id="btn-back-stocks" style="margin-bottom:0;">← 返回股票列表</button>
      <button class="btn-pill-subtle" id="btn-edit-stock">编辑股票</button>
    </div>

    <div class="page-header" style="margin-bottom:10px;">
      <div>
        <h1 class="page-title" style="font-size:23px;">${esc(stock.name)}</h1>
        ${stock.code ? `<span class="page-date">${esc(stock.code)}${stock.note ? ' · ' + esc(stock.note) : ''}</span>` : stock.note ? `<span class="page-date">${esc(stock.note)}</span>` : ''}
      </div>
      <span class="tag-chip" style="font-size:12px;">${m.holdingQty === 0 ? (m.totalBuyQty > 0 ? '已清仓' : '未建仓') : `持仓 ${m.holdingQty} 股`}</span>
    </div>

    <!-- 自动核算盈亏看板 -->
    <div class="card">
      <div class="metric-label">${mainPnlTitle}</div>
      <div style="display:flex;align-items:baseline;gap:10px;margin-top:4px;">
        <span class="metric-val ${pnlClass(mainPnl)}" style="font-size:28px;margin-top:0;">${fmtMoney(mainPnl, true)}</span>
        <span class="${pnlClass(mainRate)}" style="font-size:14px;font-weight:700;">${fmtPct(mainRate)}</span>
      </div>

      <div class="summary-grid">
        <div class="metric-box">
          <div class="metric-label">累计买入 (${m.buyCount}笔)</div>
          <div class="metric-val sm">${m.totalBuyQty} 股</div>
          <div class="metric-label" style="margin-top:3px;">均价 ${fmtPrice(m.avgBuyPrice)} · ${fmtMoney(m.totalBuyCost)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">累计卖出 (${m.sellCount}笔)</div>
          <div class="metric-val sm">${m.totalSellQty} 股</div>
          <div class="metric-label" style="margin-top:3px;">均价 ${fmtPrice(m.avgSellPrice)} · ${fmtMoney(m.totalSellProceeds)}</div>
        </div>
        <div class="metric-box">
          <div class="metric-label">做T摊薄成本 / 股</div>
          <div class="metric-val sm" style="color:var(--accent-text);">
            ${m.dilutedCost !== null ? fmtPrice(m.dilutedCost) : '已清仓'}
          </div>
          <div class="metric-label" style="margin-top:3px;">
            ${m.dilutedCost !== null && m.avgBuyPrice > 0
              ? `较买均 ${(m.dilutedCost - m.avgBuyPrice) <= 0 ? '降' : '升'} ${Math.abs(m.dilutedCost - m.avgBuyPrice).toFixed(3)}`
              : `累计费用 ${fmtMoney(m.totalFees)}`}
          </div>
        </div>
        <div class="metric-box">
          <div class="metric-label">${m.hasCurrentPrice && m.holdingQty !== 0 ? '持仓浮动盈亏' : '已卖出核算盈亏'}</div>
          <div class="metric-val sm ${pnlClass(m.hasCurrentPrice && m.holdingQty !== 0 ? m.floatingPnl : m.realizedPnl)}">
            ${fmtMoney(m.hasCurrentPrice && m.holdingQty !== 0 ? m.floatingPnl : m.realizedPnl, true)}
          </div>
          <div class="metric-label" style="margin-top:3px;">
            ${m.hasCurrentPrice && m.holdingQty !== 0
              ? `市值 ${fmtMoney(m.marketValue)}`
              : `净资金流 ${fmtMoney(m.netCashFlow, true)}`}
          </div>
        </div>
      </div>

      ${
        m.holdingQty !== 0
          ? `
        <form id="current-price-form" class="price-inline-bar">
          <span style="font-size:12.5px;color:var(--text-secondary);">当前参考价</span>
          <input id="input-cur-price" type="number" step="any" placeholder="输入现价" value="${m.hasCurrentPrice ? m.currentPrice : ''}" />
          <button class="btn-pill" type="submit">核算总盈亏</button>
          ${m.hasCurrentPrice ? `<button class="btn-pill-subtle" type="button" id="btn-clear-price">清空</button>` : ''}
        </form>
      `
          : ''
      }
    </div>

    <!-- 快速添加买入 / 卖出按钮 -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
      <button class="btn-buy" id="btn-add-buy">+ 添加买入</button>
      <button class="btn-sell" id="btn-add-sell">+ 添加卖出</button>
    </div>

    <!-- 买卖明细过滤 -->
    <div class="section-head" style="margin-top:4px;">
      <span class="section-title">买卖与做T明细</span>
      <div style="display:flex;gap:6px;">
        <button class="choice-chip ${tradeFilter === 'all' ? 'active' : ''}" data-tfilter="all">全部 ${trades.length}</button>
        <button class="choice-chip ${tradeFilter === 'buy' ? 'active' : ''}" data-tfilter="buy">买 ${m.buyCount}</button>
        <button class="choice-chip ${tradeFilter === 'sell' ? 'active' : ''}" data-tfilter="sell">卖 ${m.sellCount}</button>
      </div>
    </div>

    ${
      filteredTrades.length > 0
        ? filteredTrades
            .map((t) => {
              const amount = t.price * t.qty;
              return `
                <div class="trade-row" data-edit-trade="${t.id}" style="cursor:pointer;">
                  <span class="trade-badge ${t.type}">${t.type === 'buy' ? '买入' : '卖出'}</span>
                  <div class="trade-info">
                    <div class="trade-main">${fmtPrice(t.price)} × ${t.qty}股 = ${fmtMoney(amount)}</div>
                    <div class="trade-sub">
                      ${esc(t.date)}
                      ${t.tag ? ` · ${esc(t.tag)}` : ''}
                      ${t.fee > 0 ? ` · 费用 ¥${Number(t.fee).toFixed(2)}` : ''}
                      ${t.note ? ` · ${esc(t.note)}` : ''}
                    </div>
                  </div>
                  <span style="color:var(--text-muted);font-size:12px;">编辑 ›</span>
                </div>
              `;
            })
            .join('')
        : `<div class="empty-state">暂无成交记录，点击上方「+ 添加买入」或「+ 添加卖出」开始记账吧</div>`
    }
  `;

  container.querySelector('#btn-back-stocks')?.addEventListener('click', () => {
    selectedStockId = null;
    renderStocksView(container, ctx);
  });

  container.querySelector('#btn-edit-stock')?.addEventListener('click', () => openStockModal(stock));
  container.querySelector('#btn-add-buy')?.addEventListener('click', () => openTradeModal(stock.id, 'buy'));
  container.querySelector('#btn-add-sell')?.addEventListener('click', () => openTradeModal(stock.id, 'sell'));

  container.querySelector('#current-price-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = container.querySelector('#input-cur-price').value.trim();
    if (!val || Number(val) <= 0) {
      toast('请输入有效的当前价格');
      return;
    }
    store.updateStock(stock.id, { currentPrice: Number(val) });
    toast('已按现价重新核算总盈亏');
  });

  container.querySelector('#btn-clear-price')?.addEventListener('click', () => {
    store.updateStock(stock.id, { currentPrice: null });
    toast('已清空现价');
  });

  container.querySelectorAll('[data-tfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      tradeFilter = btn.dataset.tfilter;
      renderStocksView(container, ctx);
    });
  });

  container.querySelectorAll('[data-edit-trade]').forEach((row) => {
    row.addEventListener('click', () => {
      const trade = stock.trades.find((item) => item.id === row.dataset.editTrade);
      if (trade) openTradeModal(stock.id, trade.type, trade);
    });
  });
}
