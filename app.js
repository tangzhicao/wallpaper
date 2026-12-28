(() => {
  const cfg = window.SITE_CONFIG || {};
  const data = Array.isArray(window.WALLPAPERS_DATA) ? window.WALLPAPERS_DATA : [];
  const AUTH_KEY = "auramotion_gallery_unlocked_v1";

  const loginGate = document.getElementById("loginGate");
  const loginForm = document.getElementById("loginForm");
  const loginCard = loginForm;
  const passcodeInput = document.getElementById("passcodeInput");
  const rememberMe = document.getElementById("rememberMe");
  const loginError = document.getElementById("loginError");
  const galleryApp = document.getElementById("galleryApp");

  const grid = document.getElementById("galleryGrid");
  const emptyState = document.getElementById("emptyState");
  const tabsEl = document.getElementById("categoryTabs");
  const searchInput = document.getElementById("searchInput");
  const statsBar = document.getElementById("statsBar");

  const previewModal = document.getElementById("previewModal");
  const modalVideo = document.getElementById("modalVideo");
  const modalTitle = document.getElementById("modalTitle");
  const modalDesc = document.getElementById("modalDesc");
  const contactModal = document.getElementById("contactModal");
  const toastEl = document.getElementById("toast");

  let activeCategory = "全部";
  let filteredList = [...data];
  let currentIndex = -1;
  let lastRequestMsg = "";

  // Apply site configuration
  if (cfg.siteName) {
    document.title = cfg.siteName;
    document.getElementById("siteName").textContent = cfg.siteName;
    document.getElementById("loginTitle").textContent = cfg.siteName;
  }
  if (cfg.siteSubtitle) document.getElementById("siteSubtitle").textContent = cfg.siteSubtitle;
  if (cfg.loginHint) document.getElementById("loginHint").textContent = cfg.loginHint;
  if (cfg.contactTitle) document.getElementById("contactTitle").textContent = cfg.contactTitle;
  document.getElementById("contactWechat").textContent = cfg.contactWechat || "未填写";
  document.getElementById("contactQQ").textContent = cfg.contactQQ || "未填写";
  if (cfg.contactNote) document.getElementById("contactNote").textContent = cfg.contactNote;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    }
  }

  // ---------- Auth Gate ----------
  function unlock() {
    loginGate.classList.add("hidden");
    galleryApp.classList.remove("hidden");
    renderAll();
  }

  function lock() {
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem(AUTH_KEY);
    closePreview();
    galleryApp.classList.add("hidden");
    loginGate.classList.remove("hidden");
    passcodeInput.value = "";
    loginError.textContent = "";
    passcodeInput.focus();
  }

  const requiredCode = String(cfg.passcode || "").trim();
  const isSaved = localStorage.getItem(AUTH_KEY) === requiredCode || sessionStorage.getItem(AUTH_KEY) === requiredCode;
  if (!requiredCode || isSaved) {
    if (!requiredCode) document.getElementById("logoutBtn").style.display = "none";
    unlock();
  }

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const entered = passcodeInput.value.trim();
    if (entered === requiredCode) {
      if (rememberMe.checked) localStorage.setItem(AUTH_KEY, requiredCode);
      else sessionStorage.setItem(AUTH_KEY, requiredCode);
      unlock();
    } else {
      loginError.textContent = "访问口令不正确，请重试";
      loginCard.classList.remove("shake");
      void loginCard.offsetWidth;
      loginCard.classList.add("shake");
    }
  });
  document.getElementById("logoutBtn").addEventListener("click", lock);

  // ---------- Gallery Rendering ----------
  function renderStats() {
    statsBar.innerHTML = `
      <div class="stat-pill"><strong>${data.length}</strong>套精选壁纸</div>
      <div class="stat-pill"><strong>2560×1600</strong>原画分辨率</div>
      <div class="stat-pill"><strong>60fps</strong>无缝循环</div>
    `;
  }

  function renderTabs() {
    const cats = ["全部", ...new Set(data.map((d) => d.category))];
    tabsEl.innerHTML = "";
    cats.forEach((cat) => {
      const btn = document.createElement("button");
      btn.className = "tab" + (cat === activeCategory ? " active" : "");
      btn.textContent = cat;
      btn.addEventListener("click", () => {
        activeCategory = cat;
        renderTabs();
        renderGrid();
      });
      tabsEl.appendChild(btn);
    });
  }

  function renderGrid() {
    const q = searchInput.value.trim().toLowerCase();
    filteredList = data.filter((item) => {
      const matchCat = activeCategory === "全部" || item.category === activeCategory;
      const hay = `${item.id} ${item.title} ${item.category} ${item.source}`.toLowerCase();
      return matchCat && (!q || hay.includes(q));
    });

    grid.innerHTML = "";
    emptyState.style.display = filteredList.length === 0 ? "block" : "none";

    filteredList.forEach((item, idx) => {
      const card = document.createElement("article");
      card.className = "card";
      card.innerHTML = `
        <div class="thumb-wrap">
          <img src="${item.coverImage}" alt="${item.title}" loading="lazy" />
          <video muted loop playsinline preload="none"></video>
          <span class="tag-id">#${item.id}</span>
          <span class="tag-live">${item.fps}fps 动态</span>
        </div>
        <div class="card-body">
          <div class="card-title" title="${item.title}">${item.title}</div>
          <div class="card-meta">
            <span>${item.resolution} · 原片 ${item.originalSizeMB} MB</span>
            <span class="cat-chip">${item.category}</span>
          </div>
        </div>
      `;

      const vid = card.querySelector("video");
      let loaded = false;

      card.addEventListener("mouseenter", () => {
        if (!loaded) {
          vid.src = item.previewVideo;
          loaded = true;
        }
        card.classList.add("playing");
        vid.play().catch(() => {});
      });

      card.addEventListener("mouseleave", () => {
        card.classList.remove("playing");
        vid.pause();
      });

      card.addEventListener("click", () => openPreview(idx));
      grid.appendChild(card);
    });
  }

  function renderAll() {
    renderStats();
    renderTabs();
    renderGrid();
  }

  searchInput.addEventListener("input", renderGrid);

  // ---------- Preview Modal ----------
  function openPreview(idx) {
    if (idx < 0 || idx >= filteredList.length) return;
    currentIndex = idx;
    const item = filteredList[idx];
    modalTitle.textContent = `#${item.id}  ${item.title}`;
    modalDesc.textContent = `${item.resolution} · ${item.fps}fps · ${item.source} · 网页预览 ${item.previewSizeMB} MB（部署原片 ${item.originalSizeMB} MB）`;
    modalVideo.poster = item.coverImage;
    modalVideo.src = item.previewVideo;
    modalVideo.play().catch(() => {});
    previewModal.classList.add("open");
  }

  function closePreview() {
    modalVideo.pause();
    modalVideo.removeAttribute("src");
    previewModal.classList.remove("open");
    currentIndex = -1;
  }

  document.getElementById("closeModalBtn").addEventListener("click", closePreview);
  previewModal.addEventListener("click", (e) => { if (e.target === previewModal) closePreview(); });
  document.getElementById("prevBtn").addEventListener("click", () => {
    if (filteredList.length) openPreview((currentIndex - 1 + filteredList.length) % filteredList.length);
  });
  document.getElementById("nextBtn").addEventListener("click", () => {
    if (filteredList.length) openPreview((currentIndex + 1) % filteredList.length);
  });

  document.addEventListener("keydown", (e) => {
    if (!previewModal.classList.contains("open")) return;
    if (e.key === "Escape") closePreview();
    if (e.key === "ArrowLeft") document.getElementById("prevBtn").click();
    if (e.key === "ArrowRight") document.getElementById("nextBtn").click();
  });

  document.getElementById("copyCodeBtn").addEventListener("click", async () => {
    const item = filteredList[currentIndex];
    if (!item) return;
    const ok = await copyText(`#${item.id} ${item.title}`);
    showToast(ok ? `已复制编号：#${item.id}` : "复制失败，请手动记录编号");
  });

  // ---------- Contact Modal ----------
  function openContact(item) {
    const row = document.getElementById("selectedRow");
    const copyBtn = document.getElementById("copyRequestBtn");
    if (item) {
      row.style.display = "flex";
      document.getElementById("selectedText").textContent = `#${item.id} ${item.title}`;
      lastRequestMsg = `我想部署这款动态壁纸：#${item.id} ${item.title}（${item.resolution} ${item.fps}fps）`;
      copyBtn.style.display = "inline-block";
    } else {
      row.style.display = "none";
      copyBtn.style.display = "none";
      lastRequestMsg = "";
    }
    contactModal.classList.add("open");
  }

  document.getElementById("wantBtn").addEventListener("click", () => openContact(filteredList[currentIndex]));
  document.getElementById("contactBtn").addEventListener("click", () => openContact(null));
  document.getElementById("closeContactBtn").addEventListener("click", () => contactModal.classList.remove("open"));
  contactModal.addEventListener("click", (e) => { if (e.target === contactModal) contactModal.classList.remove("open"); });
  document.getElementById("copyRequestBtn").addEventListener("click", async () => {
    if (!lastRequestMsg) return;
    const ok = await copyText(lastRequestMsg);
    showToast(ok ? "已复制申请消息，发给我就行！" : "复制失败");
  });
})();
