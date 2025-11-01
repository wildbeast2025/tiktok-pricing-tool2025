// ===== 授权密钥校验 =====
const ACCESS_KEY = "8888";
const authOverlay = document.getElementById("auth-overlay");
const authBtn = document.getElementById("auth-btn");
const authInput = document.getElementById("auth-input");
const authError = document.getElementById("auth-error");

authBtn.addEventListener("click", () => {
  const v = authInput.value.trim();
  if (v === ACCESS_KEY) {
    authOverlay.style.display = "none";
  } else {
    authError.textContent = "❌ 授权密钥错误 / Invalid key";
    authInput.value = "";
  }
});

authInput.addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    authBtn.click();
  }
});

// ===== 模式切换（正向定价 / 反推利润） =====
const forwardBtn = document.getElementById("forwardBtn");
const reverseBtn = document.getElementById("reverseBtn");
const forwardPanel = document.getElementById("forwardPanel");
const reversePanel = document.getElementById("reversePanel");

forwardBtn.addEventListener("click", () => {
  forwardBtn.classList.add("active");
  reverseBtn.classList.remove("active");
  forwardPanel.classList.add("show");
  reversePanel.classList.remove("show");
});

reverseBtn.addEventListener("click", () => {
  reverseBtn.classList.add("active");
  forwardBtn.classList.remove("active");
  reversePanel.classList.add("show");
  forwardPanel.classList.remove("show");
});

// ===== 导航平滑滚动 =====
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', function(e) {
    e.preventDefault();
    const target = document.querySelector(this.getAttribute('href'));
    if (!target) return;
    window.scrollTo({
      top: target.offsetTop - 80,
      behavior: 'smooth'
    });
  });
});

// ===== 汇率获取 =====
let rates = {
  GBP: 9.0,
  EUR: 7.8,
  JPY: 0.048
};

async function fetchRates() {
  try {
    const res = await fetch('https://api.exchangerate.host/latest?base=CNY');
    const data = await res.json();
    rates = {
      GBP: 1 / data.rates.GBP,
      EUR: 1 / data.rates.EUR,
      JPY: 1 / data.rates.JPY
    };
  } catch (e) {
    // 如果接口失败，保留默认rates
  }

  // 更新顶部汇率条展示
  const liveRatesEl = document.getElementById("liveRates");
  liveRatesEl.textContent =
    "实时汇率 Live FX | GBP " + rates.GBP.toFixed(2) +
    " | EUR " + rates.EUR.toFixed(2) +
    " | JPY " + rates.JPY.toFixed(3);

  // 刷新计算
  calcForward();
  calcReverse();
}

// ===== 符号获取 =====
function getSymbol(currency) {
  switch(currency) {
    case 'GBP': return '£';
    case 'EUR': return '€';
    case 'JPY': return '¥';
    default: return '¥';
  }
}

// ===== 物流运费表（站点本地币） =====
// 这里仍然使用 0-0.45kg 档的 linear 方式，和之前一致
const baseRates = {
  GBP: { parcel: 1.86, kg: 5.1 },
  EUR: { parcel: 3.3,  kg: 4.1 },
  JPY: { parcel: 530, kg: 200 }
};

// ===== 正向定价计算：成本 -> 售价（含佣金/退货率/广告成本） =====
function calcForward() {
  const country = document.getElementById('country').value;

  const costCNY = parseFloat(document.getElementById('cost_forward').value) || 0;
  const weight = parseFloat(document.getElementById('weight_forward').value) || 0;

  const mode = document.getElementById('price_mode_forward').value;
  const marginPctInput = parseFloat(document.getElementById('margin_forward').value) || 0;
  const profitFixedCNY = parseFloat(document.getElementById('profit_forward').value) || 0;

  const adCostCNY = parseFloat(document.getElementById('adcost_forward').value) || 0;
  const commissionPct = parseFloat(document.getElementById('commission_forward').value) || 0;
  const returnPct = parseFloat(document.getElementById('return_forward').value) || 0;

  // 每1本地币 = ? RMB
  const rmbPerLocal = rates[country] || 9.0;

  // 运费(本地币)
  const shipLocal = baseRates[country].parcel + baseRates[country].kg * weight;
  // 运费(RMB)
  const shipCNY = shipLocal * rmbPerLocal;

  // 有广告成本情况下的 实际总成本 (人民币)
  // 产品成本 + 物流成本 + 广告费
  const effectiveCostCNY = costCNY + shipCNY + adCostCNY;

  // 收入到手系数：扣掉平台佣金和退货损耗
  const takeRate = 1 - (commissionPct / 100) - (returnPct / 100);
  // 目标利润率（以到手收入为基准）
  const marginPct = marginPctInput / 100;

  let revenueAfterFeesCNY; // 到手收入(人民币)

  if (mode === 'margin') {
    // 到手收入 = 成本 / (1 - 目标利润率)
    revenueAfterFeesCNY = effectiveCostCNY / (1 - marginPct);
  } else {
    // 固定利润：到手收入 = 成本 + 固定利润
    revenueAfterFeesCNY = effectiveCostCNY + profitFixedCNY;
  }

  // 售价(本地币) = 到手收入(人民币) / [ takeRate * 汇率 ]
  const finalLocal = revenueAfterFeesCNY / (takeRate * rmbPerLocal);

  const finalLocalRounded = finalLocal.toFixed(2);
  const finalCNY = (finalLocal * rmbPerLocal).toFixed(2);

  document.getElementById('priceLocal_forward').textContent = getSymbol(country) + finalLocalRounded;
  document.getElementById('priceRMB_forward').textContent = "≈ " + finalCNY + " RMB";
}

// ===== 反推利润计算：售价 -> 净利润（含佣金/退货率/广告成本） =====
function calcReverse() {
  const country = document.getElementById('country').value;

  const sellLocal = parseFloat(document.getElementById('sell_reverse').value) || 0;
  const weightR = parseFloat(document.getElementById('weight_reverse').value) || 0;
  const costCNY_R = parseFloat(document.getElementById('cost_reverse').value) || 0;
  const adCostCNY_R = parseFloat(document.getElementById('adcost_reverse').value) || 0;
  const commissionPctR = parseFloat(document.getElementById('commission_reverse').value) || 0;
  const returnPctR = parseFloat(document.getElementById('return_reverse').value) || 0;

  const rmbPerLocal = rates[country] || 9.0; // 1本地币 = ? RMB

  // 运费(本地币)
  const shipLocalR = baseRates[country].parcel + baseRates[country].kg * weightR;
  // 运费(RMB)
  const shipCNY_R = shipLocalR * rmbPerLocal;

  // 成本合计(人民币) = 成本 + 运费 + 广告
  const effectiveCostCNY_R = costCNY_R + shipCNY_R + adCostCNY_R;

  // 平台&退货后的到手比例
  const takeRateR = 1 - (commissionPctR / 100) - (returnPctR / 100);

  // 到手收入(人民币) = 售价本地币 * 汇率 * 到手比例
  const revenueAfterFeesCNY_R = sellLocal * rmbPerLocal * takeRateR;

  // 净利润(人民币)
  const profitCNY = revenueAfterFeesCNY_R - effectiveCostCNY_R;

  // 净利润率 = 净利润 / 到手收入
  let profitRate = 0;
  if (revenueAfterFeesCNY_R > 0) {
    profitRate = (profitCNY / revenueAfterFeesCNY_R) * 100;
  }

  document.getElementById('profitAmount_reverse').textContent = profitCNY.toFixed(2) + " RMB";
  document.getElementById('profitRate_reverse').textContent = profitRate.toFixed(2) + " %";
}

// ===== 事件绑定 =====
[
 'country',
 'cost_forward','weight_forward','price_mode_forward',
 'margin_forward','profit_forward',
 'adcost_forward','commission_forward','return_forward'
].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    calcForward();
    calcReverse(); // 同时刷新反推视图
  });
});

[
 'sell_reverse','weight_reverse','cost_reverse',
 'adcost_reverse','commission_reverse','return_reverse'
].forEach(id => {
  document.getElementById(id).addEventListener('input', () => {
    calcForward();
    calcReverse();
  });
});

// ===== 初始化 =====
window.onload = async () => {
  await fetchRates();
  calcForward();
  calcReverse();
};
