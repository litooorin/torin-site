try { document.documentElement.dataset.theme = localStorage.getItem('torin-theme') === 'light' ? 'light' : 'dark'; } catch (_) {}
function toggleTheme() {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('torin-theme', theme); } catch (_) {}
  updateThemeButton();
}
function updateThemeButton() {
  const button = document.getElementById('themeToggle');
  if (button) button.textContent = document.documentElement.dataset.theme === 'light' ? '🌙 深色模式' : '☀️ 浅色模式';
}
// ===== 1. 你的 Supabase 钥匙 =====
const SUPABASE_URL = "https://roeykcxwcfynqpyrnsrq.supabase.co";
const SUPABASE_KEY = "sb_publishable_QuJwdhm2T3wNgPHpvGtCNg_WZvbyP6h";
// =================================

let sb = null;
try {
  if (window.supabase && SUPABASE_KEY.startsWith("eyJ") || SUPABASE_KEY.startsWith("sb_")) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  } else if (window.supabase) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }
} catch (e) {
  console.warn("Supabase 初始化提示:", e);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// 2. 自动给全站 6 个页面装上统一的顶部导航栏与页脚
async function initLayout(activePath) {
  let user = null;
  try {
    if (sb) {
      const { data } = await sb.auth.getUser();
      user = data ? data.user : null;
    }
  } catch (e) {
    console.warn("获取登录状态失败，请检查 app.js 密钥:", e);
  }

  const authText = user ? `👤 ${escapeHtml(user.email.split("@")[0])}` : "🔐 登录 / 注册";

  document.body.insertAdjacentHTML("afterbegin", `
    <header>
      <div class="nav">
        <a href="/" class="logo"><span class="mark">T</span>torin.cc.cd</a>
        <nav class="links">
          <a href="/" class="${activePath==='/'?'active':''}">首页</a>
          <a href="/board" class="${activePath==='/board'?'active':''}">讨论区</a>
          <a href="/lab" class="${activePath==='/lab'?'active':''}">实验室</a>
          <a href="/focus" class="${activePath==='/focus'?'active':''}">自习室</a>
          <details class="more-nav"><summary>更多功能</summary><div class="more-menu"><a href="/notebook">📝 随手笔记</a><a href="/bookmarks">🔖 网址收藏夹</a><a href="/habits">🌱 习惯打卡</a><a href="/dates">📅 纪念日</a><a href="/convert">📏 单位换算</a><a href="/draw">🎨 轻画板</a></div></details>
          <button type="button" class="btn-ghost" id="themeToggle" onclick="toggleTheme()">☀️ 浅色模式</button><a href="/auth" class="${activePath==='/auth'?'active':''}" style="color:var(--green)">${authText}</a>
        </nav>
      </div>
    </header>
  `);

  document.body.insertAdjacentHTML("beforeend", `
    <footer>&copy; 2026 Torin Community &bull; Powered by <strong>torin.cc.cd</strong> &amp; Supabase</footer>
  `);
  updateThemeButton();
  return user;
}


