(() => {
  const page = document.querySelector(".bv-job-hunt");
  if (!page) return;

  const STORAGE_KEY = "bubblevan.ai-job-hunt.v1";
  const profileDefaults = {
    roles: [],
    cities: ["深圳"],
    skills: [],
    companies: [],
    stage: "不限",
    summary: "",
  };
  const statusLabels = {
    discovered: "待核实",
    saved: "已收藏",
    applied: "已投递",
    interview: "面试中",
    offer: "Offer",
    paused: "暂缓",
  };
  const statusPrompts = {
    saved: "核对招聘官网、职位要求和截止时间，再决定是否投递。",
    applied: "记录投递日期与渠道；若一周内没有更新，可以礼貌跟进。",
    interview: "复盘 JD 要求，准备项目证据和岗位相关问题。",
    offer: "整理职责、成长空间、工作地点和薪酬信息，按自己的优先级评估。",
  };

  const seedNode = document.getElementById("job-search-seed");
  let seedJobs = [];
  if (seedNode) {
    try {
      const parsedSeed = JSON.parse(seedNode.textContent || "[]");
      seedJobs = Array.isArray(parsedSeed)
        ? parsedSeed
        : typeof parsedSeed === "string"
          ? JSON.parse(parsedSeed)
          : [];
      if (!Array.isArray(seedJobs)) seedJobs = [];
    } catch {
      seedJobs = [];
    }
  }
  const list = document.getElementById("job-list");
  const cardTemplate = document.getElementById("job-card-template");
  const toastNode = document.getElementById("job-hunt-toast");
  const filterButtons = [...page.querySelectorAll("[data-filter]")];
  const profileDialog = document.getElementById("profile-dialog");
  const addDialog = document.getElementById("add-job-dialog");
  const detailDialog = document.getElementById("job-detail-dialog");
  const searchInput = document.getElementById("job-search-query");
  const emptyState = page.querySelector("[data-empty-state]");
  let activeFilter = "all";
  let toastTimer;

  function safeReadState() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        profile: { ...profileDefaults, ...(stored.profile || {}) },
        entries: stored.entries && typeof stored.entries === "object" ? stored.entries : {},
        extraJobs: Array.isArray(stored.extraJobs) ? stored.extraJobs : [],
        profileTouched: Boolean(stored.profileTouched),
      };
    } catch (error) {
      return { profile: { ...profileDefaults }, entries: {}, extraJobs: [] };
    }
  }

  const state = safeReadState();

  function persist() {
    try {
      state.profileTouched = Boolean(state.profileTouched);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  }

  function showToast(message) {
    toastNode.textContent = message;
    toastNode.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastNode.hidden = true;
    }, 3000);
  }

  function normalizedList(value) {
    if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
    return String(value || "").split(/[，,、\n]/).map((item) => item.trim()).filter(Boolean);
  }

  function allJobs() {
    return [...seedJobs, ...state.extraJobs];
  }

  function entryFor(id) {
    return state.entries[id] || { status: "discovered", updatedAt: "" };
  }

  function includesTerm(text, terms) {
    const haystack = String(text || "").toLocaleLowerCase();
    return terms.some((term) => haystack.includes(String(term).toLocaleLowerCase()));
  }

  function hasMatchProfile() {
    return [state.profile.roles, state.profile.skills, state.profile.companies]
      .some((value) => normalizedList(value).length > 0);
  }

  function matchScore(job) {
    const roles = normalizedList(state.profile.roles);
    const cities = normalizedList(state.profile.cities);
    const skills = normalizedList(state.profile.skills);
    const companies = normalizedList(state.profile.companies);
    if (!hasMatchProfile()) return null;
    const titleText = `${job.title || ""} ${job.direction || ""}`;
    const skillText = `${normalizedList(job.skills).join(" ")} ${job.direction || ""}`;
    const parts = [];
    if (roles.length) parts.push([includesTerm(titleText, roles) ? 100 : 0, 0.4]);
    if (cities.length) parts.push([includesTerm(job.city, cities) ? 100 : 0, 0.15]);
    if (skills.length) {
      const skillHits = skills.filter((skill) => includesTerm(skillText, [skill])).length;
      parts.push([Math.round((skillHits / skills.length) * 100), 0.4]);
    }
    if (companies.length) parts.push([includesTerm(job.company, companies) ? 100 : 0, 0.05]);
    const totalWeight = parts.reduce((sum, item) => sum + item[1], 0);
    return Math.round(parts.reduce((sum, item) => sum + item[0] * item[1], 0) / totalWeight);
  }

  function fitReason(job) {
    const terms = normalizedList(state.profile.skills);
    const jobTerms = [...normalizedList(job.skills), job.direction || ""];
    const hits = terms.filter((skill) => includesTerm(jobTerms.join(" "), [skill]));
    const roleMatch = includesTerm(`${job.title} ${job.direction || ""}`, normalizedList(state.profile.roles));
    const cityMatch = includesTerm(job.city, normalizedList(state.profile.cities));
    if (!hasMatchProfile()) {
      return "本轮在公司官网核到深圳地点。填写目标岗位或技能后，工作台才会生成个人关键词匹配；毕业届别、经验要求和在招状态仍以完整 JD 为准。";
    }
    const reasons = [];
    if (roleMatch) reasons.push("岗位名称或方向命中目标");
    else if (normalizedList(state.profile.roles).length) reasons.push("岗位名称或方向尚未命中目标词");
    if (cityMatch) reasons.push(`地点符合偏好（${job.city}）`);
    if (hits.length) reasons.push(`技能有交集：${hits.slice(0, 3).join("、")}`);
    else if (terms.length) reasons.push("暂未命中已填写的技能关键词");
    return `${reasons.join("；")}。这只是关键词初筛，请再核对完整 JD、毕业届别和经验要求。`;
  }

  function makeTag(text) {
    const tag = document.createElement("span");
    tag.className = "bv-tag";
    tag.textContent = text;
    return tag;
  }

  function renderCard(job) {
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    const score = matchScore(job);
    const entry = entryFor(job.id);
    card.dataset.jobId = job.id;
    card.querySelector(".bv-job-card__logo").textContent = String(job.company || "职").trim().slice(0, 1);
    card.querySelector(".bv-job-card__company").textContent = job.company || "公司待补充";
    card.querySelector(".bv-job-card__title").textContent = job.title || "岗位名称待补充";
    const priority = job.search_priority || "P3";
    const category = job.job_category || "手工录入 / 待分类";
    const priorityNode = card.querySelector("[data-job-priority]");
    priorityNode.textContent = `${priority} · ${category}`;
    priorityNode.dataset.priority = priority;
    card.querySelector("[data-job-score]").textContent = score === null ? "—" : `${score}%`;
    card.querySelector("[data-score-label]").textContent = score === null ? "待画像" : "关键词匹配";
    card.querySelector(".bv-job-card__meta").replaceChildren(
      ...[job.city, job.work_type || "类型待核实", job.official_update || "官网日期待核实"].filter(Boolean).map((value) => {
        const item = document.createElement("span");
        item.textContent = value;
        return item;
      }),
    );
    card.querySelector(".bv-job-card__summary").textContent = job.summary || "尚未添加岗位摘要。";
    card.querySelector("[data-job-fit]").textContent = fitReason(job);
    const skillList = card.querySelector(".bv-job-card__skills");
    skillList.replaceChildren(...normalizedList(job.skills).slice(0, 5).map(makeTag));
    card.querySelector(".bv-job-card__source").textContent = job.source || "手工录入";
    const status = card.querySelector("[data-job-status]");
    const statusId = `status-${job.id}`;
    status.id = statusId;
    status.setAttribute("aria-label", `${job.company || "岗位"} ${job.title || ""}的跟踪状态`);
    status.dataset.jobStatus = job.id;
    status.value = statusLabels[entry.status] ? entry.status : "discovered";
    card.querySelector("[data-open-job]").dataset.openJob = job.id;
    return card;
  }

  function updateProfile() {
    const roles = normalizedList(state.profile.roles);
    const cities = normalizedList(state.profile.cities);
    const skills = normalizedList(state.profile.skills);
    const chips = [...roles.slice(0, 2), ...cities.slice(0, 2), ...skills.slice(0, 2)];
    const focus = [...roles, ...skills, ...normalizedList(state.profile.companies)].slice(0, 2);
    const summary = state.profile.summary.trim();
    page.querySelector("[data-profile-summary]").textContent = summary || (hasMatchProfile()
      ? `正在按 ${focus.join("、")} 探索 ${cities.slice(0, 3).join("、") || "不限城市"} 的机会。`
      : `本轮目标城市：${cities.join("、") || "不限"}。补充目标岗位或技能后，才会生成个人关键词匹配。`);
    page.querySelector("[data-profile-chips]").replaceChildren(...chips.map(makeTag));
    page.querySelector("[data-profile-status]").textContent = state.profileTouched ? "已使用你的求职画像" : `仅使用本轮目标城市：${cities.join("、") || "不限"}`;
  }

  function updateMetrics(jobs) {
    const statuses = jobs.map((job) => entryFor(job.id).status);
    const count = (status) => statuses.filter((item) => item === status).length;
    page.querySelector('[data-metric="discovered"]').textContent = count("discovered");
    page.querySelector('[data-metric="saved"]').textContent = count("saved");
    page.querySelector('[data-metric="applied"]').textContent = statuses.filter((item) => ["applied", "interview", "offer"].includes(item)).length;
    page.querySelector('[data-metric="interviews"]').textContent = count("interview") + count("offer");
    page.querySelector('[data-metric="interview-count"]').textContent = count("interview");
    page.querySelector('[data-metric="offer-count"]').textContent = count("offer");
  }

  function updateFollowUps(jobs) {
    const active = jobs
      .filter((job) => ["saved", "applied", "interview", "offer"].includes(entryFor(job.id).status))
      .sort((a, b) => (entryFor(b.id).updatedAt || "").localeCompare(entryFor(a.id).updatedAt || ""));
    const listNode = page.querySelector("[data-follow-list]");
    page.querySelector("[data-follow-count]").textContent = `${active.length} 项`;
    if (!active.length) {
      const empty = document.createElement("div");
      empty.className = "bv-job-hunt__follow-empty";
      const icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "↗";
      const text = document.createElement("p");
      text.textContent = "收藏岗位或记录投递后，这里会提示你继续准备和跟进。";
      empty.append(icon, text);
      listNode.replaceChildren(empty);
      return;
    }
    listNode.replaceChildren(...active.slice(0, 5).map((job) => {
      const status = entryFor(job.id).status;
      const item = document.createElement("div");
      item.className = "bv-job-hunt__follow-item";
      const title = document.createElement("strong");
      title.textContent = `${job.company} · ${job.title}`;
      const note = document.createElement("span");
      note.textContent = `${statusLabels[status]}：${statusPrompts[status] || "继续核实 JD，并准备与岗位相关的项目材料。"}`;
      item.append(title, note);
      return item;
    }));
  }

  function renderJobs() {
    const jobs = allJobs();
    const query = searchInput.value.trim().toLocaleLowerCase();
    let visible = jobs.filter((job) => {
      const status = entryFor(job.id).status;
      if (activeFilter === "recommended" && (matchScore(job) === null || matchScore(job) < 70)) return false;
      if (activeFilter === "saved" && status !== "saved") return false;
      if (activeFilter === "applied" && !["applied", "interview", "offer"].includes(status)) return false;
      if (query) {
        const haystack = [job.title, job.company, job.city, job.direction, job.experience, job.summary, job.source, ...normalizedList(job.skills)].join(" ").toLocaleLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
    const priorityRank = { P1: 1, P2: 2, P3: 3 };
    visible = visible.sort((a, b) => {
      const priorityDiff = (priorityRank[a.search_priority] || 3) - (priorityRank[b.search_priority] || 3);
      return priorityDiff || ((matchScore(b) ?? 0) - (matchScore(a) ?? 0));
    });
    list.replaceChildren(...visible.map(renderCard));
    page.querySelector("[data-result-count]").textContent = `显示 ${visible.length} / ${jobs.length}`;
    emptyState.hidden = visible.length > 0;
    updateMetrics(jobs);
    updateFollowUps(jobs);
    updateProfile();
  }

  function openDialog(dialog) {
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  }

  function fillProfileForm() {
    const form = document.getElementById("profile-form");
    form.elements.roles.value = normalizedList(state.profile.roles).join("、");
    form.elements.cities.value = normalizedList(state.profile.cities).join("、");
    form.elements.skills.value = normalizedList(state.profile.skills).join("、");
    form.elements.companies.value = normalizedList(state.profile.companies).join("、");
    form.elements.stage.value = state.profile.stage || "实习 / 校招";
    form.elements.summary.value = state.profile.summary || "";
  }

  function openJobDetails(jobId) {
    const job = allJobs().find((item) => item.id === jobId);
    if (!job) return;
    document.querySelector("[data-detail-company]").textContent = job.company || "岗位详情";
    document.querySelector("[data-detail-title]").textContent = job.title || "岗位名称待补充";
    document.querySelector("[data-detail-meta]").replaceChildren(...[job.search_priority ? `${job.search_priority} 搜索优先级` : "P3 / 待分类", job.job_category, job.city, job.work_type, job.experience, job.official_update ? `官网信息：${job.official_update}` : "官网更新时间待核实", job.verified_on ? `查询核验：${job.verified_on}` : ""].filter(Boolean).map((value) => {
      const item = document.createElement("span");
      item.className = "bv-tag";
      item.textContent = value;
      return item;
    }));
    document.querySelector("[data-detail-summary]").textContent = job.summary || "尚未记录岗位职责。";
    document.querySelector("[data-detail-fit]").textContent = fitReason(job);
    document.querySelector("[data-detail-skills]").replaceChildren(...normalizedList(job.skills).map(makeTag));
    const sourceText = job.source || "手工录入";
    document.querySelector("[data-detail-source]").textContent = `信息来源：${sourceText}。${job.source_status || "投递前请复核官网职位状态与要求。"}`;
    const link = document.querySelector("[data-detail-link]");
    const validUrl = validatedHttpUrl(job.source_url);
    if (validUrl) {
      link.href = validUrl;
      link.hidden = false;
    } else {
      link.removeAttribute("href");
      link.hidden = true;
    }
    openDialog(detailDialog);
  }

  function validatedHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "";
    } catch (error) {
      return "";
    }
  }

  function saveStatus(jobId, status) {
    if (!statusLabels[status]) return;
    state.entries[jobId] = { status, updatedAt: new Date().toISOString() };
    const saved = persist();
    renderJobs();
    showToast(saved ? `已更新：${statusLabels[status]}` : "本次状态已更新，但浏览器存储不可用，刷新后可能丢失。");
  }

  function makeResearchPrompt() {
    const profile = state.profile;
    const existing = allJobs().filter((job) => ["saved", "applied", "interview", "offer"].includes(entryFor(job.id).status));
    const excluded = existing.length ? existing.map((job) => `${job.company}｜${job.title}`).join("、") : "暂无";
    return [
      "请按分轮、逐公司方式做深圳 AI 求职搜集，不要用一条宽泛查询替代逐岗核验。先建立至少 50 家的大、中、小型企业、AI 创业公司与深圳研发机构清单，覆盖互联网、电商、终端/通信、制造、金融科技、机器人和自动驾驶；可继续补充新发现的雇主。先建覆盖表，再逐家查职位。",
      `求职阶段：${profile.stage || "待填写"}`,
      `目标城市：${normalizedList(profile.cities).join("、") || "深圳"}`,
      `岗位优先顺序：P1 AI 应用、Agent、AI 后端、AI Infra、平台/推理工程；P2 AI 数据工程、训练数据、数据质量、数据飞轮/数据闭环；P3 算法、模型研究与算法工程（保留收集，搜索顺序较低）。不要把传统统计分析岗位当作 AI 数据岗。`,
      `目标岗位补充：${normalizedList(profile.roles).join("、") || "先按上述三档覆盖；不要因画像为空而漏掉相关岗位"}`,
      `技能 / 领域：${normalizedList(profile.skills).join("、") || "待填写，不据此排除岗位"}`,
      `目标公司：${normalizedList(profile.companies).join("、") || "逐家覆盖当前公司清单，并补充官网有深圳研发/AI 招聘的相邻公司"}`,
      `个人经历摘要：${profile.summary || "尚未填写；不要编造个人匹配理由或匹配分"}`,
      `已在跟踪、请勿重复：${excluded}`,
      "第一轮：先按行业和规模建立公司表（大型互联网/终端/通信/制造、深圳本地中型科技公司、AI/机器人创业公司）。对每家公司单独打开公司官方招聘入口，分别检查校招、实习、社招及博士招聘；职位页要检查分页、筛选城市、子业务和近期更新。",
      "第二轮深搜：第一轮完成后继续问‘确定只有这些吗？能否再深度搜一轮？’；逐一复查无结果公司、职位列表后续页、职位详情里的工作城市、招聘批次、公司子品牌/业务线，以及最近新增岗位。打不开或列表动态加载失败要记录原因，留待后续，不得把没查到写成没有岗位。",
      "官方核验：岗位库只放公司官网或公司官方招聘系统能确认职位名称、深圳地点和原始链接的岗位。BOSS、学校就业网、公众号、搜索摘要等只能帮助发现公司/岗位，未回到官网确认时放入‘地点/职位待核’线索表。记录官网更新时间、招聘批次、城市（尽量到区）、学历/毕业时间/经验要求和状态。",
      "覆盖表至少包含：公司、企业规模层级、行业、官方招聘入口、检索轮次、检索状态（已找到深圳岗位/官网已查未找到/城市或批次待核/入口已定位待逐岗检索）、已确认岗位数、待核线索数、查询日期、本轮结论、下一轮动作。每家公司都要有明确状态；不要宣称穷尽全深圳雇主。",
      "岗位表字段：公司、岗位名、P1/P2/P3、岗位类别、工作地点、校招/实习/社招、发布日期/更新时间、职责摘要、硬性资格、官网来源名称、原始 JD 直达链接、核验状态、查询日期。分开保存已确认岗位、地点待核线索、官网来源和投递跟进；按岗位和公司去重。",
      "第二轮汇报时说明查过多少家公司、确认多少深圳岗位、无结果多少家、地点待核多少条、哪些入口受阻以及下一轮要查什么。只输出能由页面支持的事实；薪资未公开就留空，不自动投递。",
    ].join("\n");
  }

  async function copyResearchPrompt() {
    const prompt = makeResearchPrompt();
    try {
      await navigator.clipboard.writeText(prompt);
      showToast("搜岗提示词已复制，可以交给你使用的 AI 继续检索。");
    } catch (error) {
      const helper = document.createElement("textarea");
      helper.value = prompt;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.append(helper);
      helper.select();
      const copied = document.execCommand("copy");
      helper.remove();
      showToast(copied ? "搜岗提示词已复制。" : "浏览器未允许复制，请使用 HTTPS 页面或手动复制。");
    }
  }

  page.addEventListener("click", (event) => {
    const profileButton = event.target.closest("[data-open-profile]");
    if (profileButton) {
      fillProfileForm();
      openDialog(profileDialog);
      return;
    }
    const addButton = event.target.closest("[data-open-add]");
    if (addButton) {
      document.getElementById("add-job-form").reset();
      openDialog(addDialog);
      return;
    }
    const closeButton = event.target.closest("[data-close-dialog]");
    if (closeButton) {
      closeButton.closest("dialog")?.close();
      return;
    }
    const filterButton = event.target.closest("[data-filter]");
    if (filterButton) {
      if (filterButton.dataset.filter === "recommended" && !hasMatchProfile()) {
        showToast("先补充目标岗位或技能，再生成个人关键词匹配。");
        return;
      }
      activeFilter = filterButton.dataset.filter;
      filterButtons.forEach((button) => {
        const selected = button === filterButton;
        button.classList.toggle("is-active", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      renderJobs();
      return;
    }
    const detailButton = event.target.closest("[data-open-job]");
    if (detailButton) {
      openJobDetails(detailButton.dataset.openJob);
      return;
    }
    const promptButton = event.target.closest("[data-copy-prompt]");
    if (promptButton) copyResearchPrompt();
  });

  list.addEventListener("change", (event) => {
    const select = event.target.closest("[data-job-status]");
    if (select) saveStatus(select.dataset.jobStatus, select.value);
  });

  document.getElementById("profile-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    state.profile = {
      roles: normalizedList(form.elements.roles.value),
      cities: normalizedList(form.elements.cities.value),
      skills: normalizedList(form.elements.skills.value),
      companies: normalizedList(form.elements.companies.value),
      stage: form.elements.stage.value,
      summary: form.elements.summary.value.trim(),
    };
    state.profileTouched = true;
    persist();
    profileDialog.close();
    renderJobs();
    showToast("求职画像已保存，并重新计算了岗位匹配度。");
  });

  document.getElementById("add-job-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const urlValue = form.elements.sourceUrl.value.trim();
    if (urlValue && !validatedHttpUrl(urlValue)) {
      form.elements.sourceUrl.setCustomValidity("请输入以 http:// 或 https:// 开头的有效链接。");
      form.elements.sourceUrl.reportValidity();
      return;
    }
    form.elements.sourceUrl.setCustomValidity("");
    const id = `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const job = {
      id,
      company: form.elements.company.value.trim(),
      title: form.elements.title.value.trim(),
      city: form.elements.city.value.trim() || "地点待核实",
      work_type: form.elements.workType.value,
      salary: "薪资待核实",
      published: "",
      source: "手工录入 · 待核实",
      source_url: validatedHttpUrl(urlValue),
      summary: form.elements.summary.value.trim() || "请补充岗位职责，并核实招聘来源。",
      skills: [],
      official_update: "手工录入 · 待核实",
      source_status: "请先核对原始招聘来源。",
      fit: "人工录入岗位；请对照原始 JD 和求职画像确认匹配度。",
    };
    state.extraJobs.push(job);
    state.entries[id] = { status: "saved", updatedAt: new Date().toISOString() };
    persist();
    addDialog.close();
    form.reset();
    activeFilter = "all";
    filterButtons.forEach((button) => {
      const selected = button.dataset.filter === "all";
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    renderJobs();
    showToast("岗位已加入跟踪。请在投递前核实原始 JD。");
  });

  searchInput.addEventListener("input", renderJobs);
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      searchInput.focus();
    }
  });

  document.querySelectorAll(".bv-job-hunt__dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  renderJobs();
})();
