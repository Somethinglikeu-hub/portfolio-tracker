// Portfolio Tracker PWA - Main Application Logic

const STORAGE_KEY = 'portfolio-tracker-assets';
let assets = [];
let currentFilter = 'all';
let editingId = null;
let chart = null;

// Type configurations
const TYPE_CONFIG = {
  commodity: { icon: '🥇', label: 'Emtia', color: '#ffd700' },
  stock: { icon: '📈', label: 'Hisse', color: '#00a3e0' },
  currency: { icon: '💵', label: 'Döviz', color: '#00d4aa' },
  crypto: { icon: '₿', label: 'Kripto', color: '#f7931a' }
};

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
  loadAssets();
  render();
  setupInstallPrompt();
  if (typeof Chart === 'function') {
    initChart();
    updateChart();
  } else {
    document.querySelector('.chart-container').hidden = true;
  }
  if (new URLSearchParams(location.search).get('action') === 'add') {
    openModal();
    const url = new URL(location.href);
    url.searchParams.delete('action');
    history.replaceState(history.state, '', url);
  }
});

// Storage
function loadAssets() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      assets = JSON.parse(stored);
    } catch (e) {
      assets = [];
    }
  }
}

function saveAssets() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assets));
}

// Modal
function openModal(asset = null) {
  const modal = document.getElementById('modalOverlay');
  const form = document.getElementById('assetForm');
  const title = document.getElementById('modalTitle');
  
  form.reset();
  editingId = null;
  document.getElementById('assetId').value = '';
  
  if (asset) {
    editingId = asset.id;
    title.textContent = 'Varlık Düzenle';
    document.getElementById('assetId').value = asset.id;
    document.getElementById('assetType').value = asset.type;
    document.getElementById('assetSymbol').value = asset.symbol;
    document.getElementById('assetName').value = asset.name;
    document.getElementById('assetQuantity').value = asset.quantity;
    document.getElementById('assetBuyPrice').value = asset.buyPrice;
    document.getElementById('assetCurrentPrice').value = asset.currentPrice;
    updateFields();
  } else {
    title.textContent = 'Varlık Ekle';
  }
  
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(event) {
  if (event && event.target !== event.currentTarget) return;
  document.getElementById('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
  editingId = null;
}

// Form handling
document.getElementById('assetForm').addEventListener('submit', (e) => {
  e.preventDefault();
  saveAsset();
});

function saveAsset() {
  const id = document.getElementById('assetId').value || crypto.randomUUID();
  const asset = {
    id,
    type: document.getElementById('assetType').value,
    symbol: document.getElementById('assetSymbol').value.toUpperCase().trim(),
    name: document.getElementById('assetName').value.trim(),
    quantity: parseFloat(document.getElementById('assetQuantity').value),
    buyPrice: parseFloat(document.getElementById('assetBuyPrice').value),
    currentPrice: parseFloat(document.getElementById('assetCurrentPrice').value),
    updatedAt: Date.now()
  };
  
  if (editingId) {
    const idx = assets.findIndex(a => a.id === editingId);
    if (idx !== -1) assets[idx] = asset;
    showToast('Varlık güncellendi', 'success');
  } else {
    assets.unshift(asset);
    showToast('Varlık eklendi', 'success');
  }
  
  saveAssets();
  closeModal();
  render();
  updateChart();
}

function updateFields() {
  // Could add type-specific field adjustments here
}

// Delete asset
function deleteAsset(id) {
  if (!confirm('Bu varlığı silmek istediğinizden emin misiniz?')) return;
  assets = assets.filter(a => a.id !== id);
  saveAssets();
  render();
  updateChart();
  showToast('Varlık silindi', 'success');
}

// Edit asset
function editAsset(id) {
  const asset = assets.find(a => a.id === id);
  if (asset) openModal(asset);
}

// Filter
function filterType(type) {
  currentFilter = type;
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === type);
  });
  render();
}

// Render list
function render() {
  const container = document.getElementById('assetList');
  const filtered = currentFilter === 'all' 
    ? assets 
    : assets.filter(a => a.type === currentFilter);
  
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M20 7l-8 8-4-4m12-4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z"/>
          <path d="M12 9v8m0 0l3-3m-3 3l-3-3"/>
        </svg>
        <p>${assets.length === 0 ? 'Henüz varlık yok. + Ekle butonuna basarak başlayın.' : 'Bu kategoride varlık bulunmuyor.'}</p>
      </div>
    `;
    updateSummary();
    return;
  }
  
  container.innerHTML = filtered.map(asset => renderAssetItem(asset)).join('');
  updateSummary();
}

function renderAssetItem(asset) {
  const config = TYPE_CONFIG[asset.type];
  const totalValue = asset.quantity * asset.currentPrice;
  const totalCost = asset.quantity * asset.buyPrice;
  const profit = totalValue - totalCost;
  const profitPct = totalCost > 0 ? (profit / totalCost) * 100 : 0;
  const isProfit = profit >= 0;
  
  return `
    <div class="asset-item" data-id="${asset.id}">
      <div class="asset-header">
        <div class="asset-info">
          <div class="asset-icon ${asset.type}">${config.icon}</div>
          <div class="asset-details">
            <h3>${escapeHtml(asset.name)}</h3>
            <span class="asset-symbol">${escapeHtml(asset.symbol)} · ${config.label}</span>
          </div>
        </div>
        <div class="asset-actions">
          <button class="btn-icon" onclick="editAsset('${asset.id}')" title="Düzenle">✏️</button>
          <button class="btn-icon delete" onclick="deleteAsset('${asset.id}')" title="Sil">🗑️</button>
        </div>
      </div>
      <div class="asset-stats">
        <div class="stat">
          <span class="stat-label">Miktar</span>
          <span class="stat-value">${formatNumber(asset.quantity)}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Değer</span>
          <span class="stat-value">${formatCurrency(totalValue)}</span>
        </div>
        <div class="stat">
          <span class="stat-label">Kâr/Zarar</span>
          <span class="stat-value ${isProfit ? 'positive' : 'negative'}">
            ${isProfit ? '+' : ''}${formatCurrency(profit)} (${isProfit ? '+' : ''}${profitPct.toFixed(2)}%)
          </span>
        </div>
      </div>
    </div>
  `;
}

// Summary cards
function updateSummary() {
  let totalValue = 0;
  let totalCost = 0;
  
  assets.forEach(a => {
    totalValue += a.quantity * a.currentPrice;
    totalCost += a.quantity * a.buyPrice;
  });
  
  const totalProfit = totalValue - totalCost;
  const totalProfitPct = totalCost > 0 ? (totalProfit / totalCost) * 100 : 0;
  const isProfit = totalProfit >= 0;
  
  document.getElementById('totalValue').textContent = formatCurrency(totalValue);
  document.getElementById('totalProfit').textContent = `${isProfit ? '+' : ''}${formatCurrency(totalProfit)}`;
  document.getElementById('totalProfit').className = `card-value profit ${isProfit ? 'positive' : 'negative'}`;
  document.getElementById('totalProfitPct').textContent = `${isProfit ? '+' : ''}${totalProfitPct.toFixed(2)}%`;
  document.getElementById('totalProfitPct').className = `card-value profit ${isProfit ? 'positive' : 'negative'}`;
}

// Chart.js
function initChart() {
  const ctx = document.getElementById('portfolioChart').getContext('2d');
  chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: [],
      datasets: [{
        data: [],
        backgroundColor: [],
        borderWidth: 0,
        borderRadius: 8,
        spacing: 2
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '70%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: getComputedStyle(document.documentElement).getPropertyValue('--text-muted').trim(),
            font: { size: 11, weight: '600' },
            padding: 16,
            usePointStyle: true,
            pointStyle: 'circle'
          }
        },
        tooltip: {
          backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg-card').trim(),
          titleColor: getComputedStyle(document.documentElement).getPropertyValue('--text').trim(),
          bodyColor: getComputedStyle(document.documentElement).getPropertyValue('--text').trim(),
          borderColor: getComputedStyle(document.documentElement).getPropertyValue('--border').trim(),
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: (ctx) => {
              const value = ctx.raw;
              const total = ctx.chart.data.datasets[0].data.reduce((a, b) => a + b, 0);
              const pct = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
              return `${ctx.label}: ${formatCurrency(value)} (${pct}%)`;
            }
          }
        }
      }
    }
  });
}

function updateChart() {
  if (!chart) return;
  
  const typeTotals = {};
  assets.forEach(a => {
    const value = a.quantity * a.currentPrice;
    typeTotals[a.type] = (typeTotals[a.type] || 0) + value;
  });
  
  const types = Object.keys(typeTotals);
  const data = types.map(t => typeTotals[t]);
  const colors = types.map(t => TYPE_CONFIG[t].color);
  const labels = types.map(t => TYPE_CONFIG[t].label);
  
  chart.data.labels = labels;
  chart.data.datasets[0].data = data;
  chart.data.datasets[0].backgroundColor = colors;
  chart.update();
}

// Helpers
const currencyFormatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});
const quantityFormatter = new Intl.NumberFormat('tr-TR', {
  maximumFractionDigits: 4
});

function formatCurrency(val) {
  return currencyFormatter.format(val);
}

function formatNumber(val) {
  return quantityFormatter.format(val);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showToast(message, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// PWA Install Prompt
let deferredPrompt = null;

function setupInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    showInstallBanner();
  });
  
  window.addEventListener('appinstalled', () => {
    hideInstallBanner();
    deferredPrompt = null;
    showToast('Uygulama yüklendi!', 'success');
  });
}

function showInstallBanner() {
  const banner = document.createElement('div');
  banner.className = 'install-banner';
  banner.id = 'installBanner';
  banner.innerHTML = `
    <p>Bu uygulamayı telefonunuza yükleyin, offline da çalışır.</p>
    <div class="btn-row">
      <button class="btn-install" onclick="installApp()">Yükle</button>
      <button class="btn-dismiss" onclick="hideInstallBanner()">Şimdi değil</button>
    </div>
  `;
  document.body.appendChild(banner);
  requestAnimationFrame(() => banner.classList.add('show'));
}

function hideInstallBanner() {
  const banner = document.getElementById('installBanner');
  if (banner) {
    banner.classList.remove('show');
    setTimeout(() => banner.remove(), 300);
  }
}

async function installApp() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') {
    showToast('Yükleme başladı', 'success');
  }
  hideInstallBanner();
  deferredPrompt = null;
}

// Export for debugging
window.portfolioApp = { assets: () => assets, save: saveAssets };