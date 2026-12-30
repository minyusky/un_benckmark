(function () {
  'use strict';
  const D = window.SKY_DATA || {};
  const $ = (s, r = document) => r.querySelector(s);
  const META = D.meta || { counts: {} };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtNum(n) {
    n = Number(n) || 0;
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
    return String(n);
  }
  function shortDate(s) { return s ? String(s).slice(0, 10) : '—'; }
  function fmtDateTime(s) {
    if (!s) return '—';
    return String(s).replace('T', ' ').replace(/(\.\d+)?([+-]\d\d:\d\d|Z)$/, '').slice(0, 19);
  }
  function domainLabel(u) {
    try {
      const x = new URL(u);
      let p = x.hostname.replace(/^www\./, '');
      if (x.pathname && x.pathname !== '/') {
        let path;
        try { path = decodeURIComponent(x.pathname); } catch (e) { path = x.pathname; }
        p += path.length > 24 ? path.slice(0, 24) + '…' : path;
      }
      return p;
    } catch (e) { return u; }
  }
  function linkHtml(u) {
    return '<a class="link" href="' + esc(u) + '" target="_blank" rel="noopener" title="' + esc(u) + '">' + esc(domainLabel(u)) + '</a>';
  }
  function linksHtml(urls, max) {
    max = max == null ? 3 : max;
    if (!urls || !urls.length) return '<span class="muted">—</span>';
    const parts = urls.slice(0, max).map(linkHtml);
    const rest = urls.length > max ? '<span class="more" title="' + esc(urls.slice(max).join('\n')) + '">+' + (urls.length - max) + '</span>' : '';
    return '<div class="links">' + parts.join('') + rest + '</div>';
  }
  function urlListHtml(urls) {
    if (!urls || !urls.length) return '<span class="muted">—</span>';
    return '<div class="url-list">' + urls.map(u => '<div>' + linkHtml(u) + ' <span class="muted small">' + esc(u) + '</span></div>').join('') + '</div>';
  }
  function badgesHtml(items, cls) {
    if (!items || !items.length) return '<span class="muted">—</span>';
    return '<div class="tag-list">' + items.map(t => '<span class="badge ' + (cls || '') + '">' + esc(t) + '</span>').join('') + '</div>';
  }
  function truncate(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n) + '…' : s;
  }

  const PLATFORM_LABELS = { hackernews: 'Hacker News', bilibili: 'Bilibili', youtube: 'YouTube', xiaohongshu: '小红书', x: 'X (Twitter)', zhihu: '知乎' };
  const PLATFORM_CLS = { hackernews: 'orange', bilibili: 'blue', youtube: 'red', xiaohongshu: 'green', x: 'purple', zhihu: 'teal' };
  const CLUSTER_LABELS = { pelican_svg: '鹈鹕 SVG', pelican_3d: '鹈鹕 3D', '3d_game': '3D 游戏', game_bot: '游戏 Bot', svg_animation: 'SVG 动画', '3d_scene': '3D 场景', app_clone: '应用克隆', other: '其他' };
  const ENG_LABELS = { views: '播放', likes: '赞', comments: '评', points: '分', shares: '转', favorites: '藏', replies: '回复', upvotes: '赞', score: '分' };

  function platformBadge(p) {
    return '<span class="badge ' + (PLATFORM_CLS[p] || '') + '">' + esc(PLATFORM_LABELS[p] || p) + '</span>';
  }
  function clusterBadge(c) {
    c = c || 'other';
    return '<span class="badge ' + (c === 'other' ? '' : 'blue') + '">' + esc(CLUSTER_LABELS[c] || c) + '</span>';
  }
  function tierBadge(t) {
    t = String(t || '').toUpperCase();
    const cls = t === 'P0' ? 'red' : t === 'P1' ? 'orange' : t === 'P2' ? '' : 'teal';
    return '<span class="badge ' + cls + '">' + esc(t || '—') + '</span>';
  }
  function engagementHtml(eng) {
    if (!eng) return '<span class="muted">—</span>';
    const parts = [];
    Object.keys(eng).forEach(k => {
      const v = eng[k];
      if (v == null || v === '' || v === 0) return;
      parts.push('<span class="badge">' + esc(ENG_LABELS[k] || k) + ' ' + esc(fmtNum(v)) + '</span>');
    });
    return parts.length ? '<div class="tag-list">' + parts.join('') + '</div>' : '<span class="muted">—</span>';
  }
  function heatScore(eng) {
    eng = eng || {};
    return (Number(eng.views) || 0) + (Number(eng.likes) || 0) * 5 + (Number(eng.points) || 0) * 10 +
      (Number(eng.comments) || 0) * 2 + (Number(eng.favorites) || 0) * 3 + (Number(eng.shares) || 0) * 3 +
      (Number(eng.replies) || 0) * 2 + (Number(eng.upvotes) || 0) * 5 + (Number(eng.score) || 0) * 5;
  }

  function detailFields(fields) {
    let html = '<div class="detail-grid">';
    fields.forEach(f => {
      if (!f) return;
      const val = (f.v == null || f.v === '') ? '<span class="muted">—</span>' : f.v;
      html += '<div class="field' + (f.full ? ' full' : '') + '"><div class="k">' + esc(f.k) + '</div><div class="v">' + val + '</div></div>';
    });
    html += '</div>';
    return html;
  }

  function createTable(mount, opts) {
    const pageSize = opts.pageSize || 50;
    const columns = opts.columns;
    let rows = [];
    let page = 1;
    const wrap = document.createElement('div');
    const tableWrap = document.createElement('div');
    tableWrap.className = 'table-wrap';
    const pagerWrap = document.createElement('div');
    pagerWrap.className = 'pager';
    wrap.appendChild(tableWrap);
    wrap.appendChild(pagerWrap);
    mount.appendChild(wrap);

    function draw() {
      const pages = Math.max(1, Math.ceil(rows.length / pageSize));
      if (page > pages) page = pages;
      if (page < 1) page = 1;
      const slice = rows.slice((page - 1) * pageSize, page * pageSize);
      let html = '<table class="data"><thead><tr>';
      columns.forEach(c => { html += '<th' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.label) + '</th>'; });
      html += '</tr></thead><tbody>';
      slice.forEach((item, i) => {
        const idx = (page - 1) * pageSize + i;
        html += '<tr class="data-row" data-idx="' + idx + '">';
        columns.forEach(c => {
          html += '<td' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + c.render(item, idx) + '</td>';
        });
        html += '</tr>';
        if (opts.detail) {
          html += '<tr class="detail-row" data-detail="' + idx + '" hidden><td colspan="' + columns.length + '">' + opts.detail(item, idx) + '</td></tr>';
        }
      });
      html += '</tbody></table>';
      if (!slice.length) {
        html = '<div style="text-align:center;color:var(--muted);padding:28px">无匹配数据</div>';
      }
      tableWrap.innerHTML = html;
      if (rows.length > pageSize) {
        pagerWrap.innerHTML = '<button data-pg="prev"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>' +
          '<span class="page-info">第 ' + page + ' / ' + pages + ' 页 · 共 ' + rows.length + ' 条</span>' +
          '<button data-pg="next"' + (page >= pages ? ' disabled' : '') + '>下一页</button>';
      } else {
        pagerWrap.innerHTML = rows.length ? '<span class="page-info">共 ' + rows.length + ' 条</span>' : '';
      }
    }

    tableWrap.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      const tr = e.target.closest('tr.data-row');
      if (!tr || !opts.detail) return;
      const d = tableWrap.querySelector('tr.detail-row[data-detail="' + tr.dataset.idx + '"]');
      if (d) d.hidden = !d.hidden;
    });
    pagerWrap.addEventListener('click', e => {
      const b = e.target.closest('button[data-pg]');
      if (!b || b.disabled) return;
      if (b.dataset.pg === 'prev' && page > 1) { page--; draw(); }
      if (b.dataset.pg === 'next') { page++; draw(); }
      wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    return {
      setRows(r) { rows = r || []; page = 1; draw(); },
      draw
    };
  }

  function fillSelect(sel, options, keepFirst) {
    const current = sel.value;
    sel.innerHTML = options.map(o => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join('');
    if (options.some(o => o.value === current)) sel.value = current;
    else if (keepFirst) sel.value = options[0].value;
  }

  function debounce(fn, ms) {
    let t;
    return function () {
      const args = arguments;
      clearTimeout(t);
      t = setTimeout(() => fn.apply(null, args), ms || 120);
    };
  }

  /* ---------- Tabs ---------- */
  const c = META.counts || {};
  const TABS = [
    { id: 'overview', label: '总览' },
    { id: 'tasks', label: '非 Benchmark 用例', count: c.tasks },
    { id: 'models', label: '模型发布 Benchmark', count: c.models_rows },
    { id: 'ranking', label: '优先级排名', count: c.ranking },
    { id: 'registry', label: 'Benchmark 注册表', count: c.registry },
    { id: 'sources', label: '数据来源明细', count: (c.hf || 0) + (c.github || 0) + (c.vendor || 0) + (c.feed || 0) }
  ];

  function buildNav() {
    const nav = $('#nav');
    nav.innerHTML = TABS.map(t => '<button data-tab="' + t.id + '">' + esc(t.label) +
      (t.count != null ? '<span class="count">' + fmtNum(t.count) + '</span>' : '') + '</button>').join('');
    nav.addEventListener('click', e => {
      const b = e.target.closest('button[data-tab]');
      if (b) go(b.dataset.tab);
    });
  }
  function go(id) {
    if (!TABS.some(t => t.id === id)) id = 'overview';
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + id));
    try { history.replaceState(null, '', '#' + id); } catch (e) {}
    window.scrollTo({ top: 0 });
  }

  /* ---------- Overview ---------- */
  function renderOverview() {
    const mount = $('#tab-overview');
    const pm = META.platform_counts || {};
    const cm = META.cluster_counts || {};
    const cards = [
      { num: c.tasks, label: '非 Benchmark 评测用例', hint: (Object.keys(pm).length) + ' 个平台', tab: 'tasks' },
      { num: c.models_rows, label: '模型发布 Benchmark 条目', hint: (c.models || 0) + ' 个新模型发布', tab: 'models' },
      { num: c.ranking, label: 'Benchmark 优先级排名', hint: 'P0 / P1 / P2 分级', tab: 'ranking' },
      { num: c.registry, label: 'Benchmark 注册表', hint: (c.registry_resolved || 0) + ' 条有公开路径', tab: 'registry' },
      { num: c.feed, label: 'Benchmark 雷达新发现', hint: 'HF 论文 + GitHub 新建仓库', tab: 'sources' },
      { num: c.hf, label: 'HF Daily Papers 筛选', hint: 'benchmark 论文', tab: 'sources' },
      { num: c.github, label: 'GitHub 新建 benchmark 仓库', hint: '含 stars/day', tab: 'sources' },
      { num: c.vendor, label: '厂商 benchmark 提及', hint: '模型卡 / 博客', tab: 'sources' }
    ];
    let html = '<div class="stats-grid">' + cards.map(x =>
      '<div class="stat" data-goto="' + x.tab + '"><div class="num">' + fmtNum(x.num) + '</div><div class="label">' + esc(x.label) + '</div><div class="hint">' + esc(x.hint) + '</div></div>'
    ).join('') + '</div>';

    html += '<div class="split"><div class="card"><h2>数据内容说明</h2><ul class="kv-list">' +
      '<li><b>非 Benchmark 评测用例</b>：从 Hacker News、Bilibili、YouTube、小红书、X、知乎采集的社区评测任务（鹈鹕 SVG / 3D 游戏 / 游戏 Bot / SVG 动画等），browser-use 自动抓取 + 模型 triage 分类。</li>' +
      '<li><b>模型发布 Benchmark</b>：各厂商新模型发布（博客 / 模型卡 / 系统卡）中公布的 benchmark 及公开下载路径。</li>' +
      '<li><b>优先级排名</b>：对 125 个 benchmark 家族按覆盖度、行业提及、公开路径质量、能力稀缺性打分分级。</li>' +
      '<li><b>Benchmark 注册表</b>：HF Daily Papers、GitHub 新建仓库、厂商发布三路来源归并出的 benchmark 实体与下载路径。</li>' +
      '<li><b>数据来源明细</b>：Benchmark 雷达新发现（monitor_agent 增量）、HF 论文、GitHub 仓库、厂商提及的原始明细。</li>' +
      '</ul></div><div class="card"><h2>当前分布</h2>' +
      '<div class="small muted" style="margin-bottom:6px">非 Benchmark 用例 · 平台分布</div>' +
      '<table class="data"><tbody>' + Object.keys(pm).map(p =>
        '<tr><td>' + platformBadge(p) + '</td><td class="nowrap">' + (pm[p] || 0) + ' 条</td></tr>').join('') +
      '</tbody></table>' +
      '<div class="small muted" style="margin:10px 0 6px">非 Benchmark 用例 · 任务类型分布</div>' +
      '<table class="data"><tbody>' + Object.keys(cm).sort((a, b) => cm[b] - cm[a]).map(k =>
        '<tr><td>' + clusterBadge(k) + '</td><td class="nowrap">' + (cm[k] || 0) + ' 条</td></tr>').join('') +
      '</tbody></table></div></div>';

    html += '<div class="card"><h2>使用提示</h2><p class="muted small">顶部切换分类；各表格支持搜索、筛选、排序与分页；点击任意数据行可展开完整详情（描述 / 提示词 / 全部链接 / 模型列表等）。数据为本地快照，重新生成：<code>python3 scripts/build_web.py</code>。</p></div>';

    mount.innerHTML = html;
    mount.querySelectorAll('.stat').forEach(el => el.addEventListener('click', () => go(el.dataset.goto)));
  }

  /* ---------- Tasks (non-benchmark) ---------- */
  function initTasks() {
    const mount = $('#tab-tasks');
    const tasks = D.tasks || [];
    const platforms = (META.platform_counts ? Object.keys(META.platform_counts) : []);
    mount.innerHTML =
      '<div class="card"><h2>非 Benchmark 评测用例 <span class="muted small">（' + tasks.length + ' 条）</span></h2>' +
      '<p class="muted small">社区/社媒上的非 benchmark 模型评测用例。点击行展开详情。</p>' +
      '<div class="toolbar">' +
      '<input type="search" id="task-search" placeholder="搜索标题、描述、模型、作者、查询词…">' +
      '<select id="task-platform"></select>' +
      '<select id="task-cluster"></select>' +
      '<select id="task-sort"><option value="date_desc">最新优先</option><option value="heat_desc">热度优先</option><option value="date_asc">最早优先</option></select>' +
      '<span class="result-count" id="task-count"></span></div>' +
      '<div id="task-table"></div></div>';

    fillSelect($('#task-platform'), [{ value: '', label: '全部平台' }].concat(platforms.map(p => ({ value: p, label: (PLATFORM_LABELS[p] || p) + ' (' + (META.platform_counts[p] || 0) + ')' }))));
    const clusters = Object.keys(META.cluster_counts || {}).sort((a, b) => (META.cluster_counts[b] || 0) - (META.cluster_counts[a] || 0));
    fillSelect($('#task-cluster'), [{ value: '', label: '全部类型' }].concat(clusters.map(k => ({ value: k, label: (CLUSTER_LABELS[k] || k) + ' (' + (META.cluster_counts[k] || 0) + ')' }))));

    const table = createTable($('#task-table'), {
      pageSize: 50,
      columns: [
        { label: '平台', cls: 'nowrap', render: t => platformBadge(t.platform) },
        { label: '标题 / 描述', cls: 'title-cell', render: t => {
            const title = t.url ? '<a href="' + esc(t.url) + '" target="_blank" rel="noopener">' + esc(t.title || '(无标题)') + '</a>' : esc(t.title || '(无标题)');
            return '<div class="t">' + title + '</div><div class="d">' + esc(truncate(t.description || t.prompt || '', 160)) + '</div>';
          } },
        { label: '类型', cls: 'nowrap', render: t => clusterBadge(t.cluster) },
        { label: '涉及模型', render: t => (t.models && t.models.length) ? '<div class="tag-list">' + t.models.slice(0, 4).map(m => '<span class="badge purple">' + esc(m) + '</span>').join('') + (t.models.length > 4 ? '<span class="more">+' + (t.models.length - 4) + '</span>' : '') + '</div>' : '<span class="muted">—</span>' },
        { label: '作者', cls: 'nowrap', render: t => esc(t.author || '—') },
        { label: '时间', cls: 'nowrap', render: t => esc(shortDate(t.published_at)) },
        { label: '热度', render: t => engagementHtml(t.engagement) }
      ],
      detail: t => detailFields([
        { k: '任务描述', v: esc(t.description || '—'), full: true },
        { k: 'Prompt', v: esc(t.prompt || '—'), full: true },
        { k: '原文证据', v: esc(t.evidence || '—'), full: true },
        { k: '链接', v: urlListHtml([t.url, t.external_url].filter(Boolean)), full: true },
        { k: '涉及模型', v: badgesHtml(t.models, 'purple') },
        { k: '平台 / 分类 / 作者', v: platformBadge(t.platform) + ' ' + clusterBadge(t.cluster) + ' ' + esc(t.author || '—') },
        { k: '发布时间 / 采集时间', v: esc(t.published_at || '—') + ' / ' + esc(t.collected_at || '—') },
        { k: '分类查询词', v: esc(t.query || '—') },
        { k: '热度明细', v: '<code>' + esc(JSON.stringify(t.engagement || {})) + '</code>', full: true }
      ])
    });

    function render() {
      const q = $('#task-search').value.trim().toLowerCase();
      const pf = $('#task-platform').value;
      const cl = $('#task-cluster').value;
      const sort = $('#task-sort').value;
      let rows = tasks.filter(t => {
        if (pf && t.platform !== pf) return false;
        if (cl && (t.cluster || 'other') !== cl) return false;
        if (!q) return true;
        const hay = [t.title, t.description, t.prompt, t.author, t.query, (t.models || []).join(' '), t.id].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      rows = rows.slice().sort((a, b) => {
        if (sort === 'heat_desc') return heatScore(b.engagement) - heatScore(a.engagement);
        const da = String(a.published_at || ''), db = String(b.published_at || '');
        return sort === 'date_asc' ? da.localeCompare(db) : db.localeCompare(da);
      });
      $('#task-count').textContent = '匹配 ' + rows.length + ' / ' + tasks.length + ' 条';
      table.setRows(rows);
    }
    $('#task-search').addEventListener('input', debounce(render));
    $('#task-platform').addEventListener('change', render);
    $('#task-cluster').addEventListener('change', render);
    $('#task-sort').addEventListener('change', render);
    render();
  }

  /* ---------- Models release benchmarks ---------- */
  function initModels() {
    const mount = $('#tab-models');
    const rowsAll = D.models || [];
    const models = [];
    rowsAll.forEach(r => { if (models.indexOf(r.model_name) === -1) models.push(r.model_name); });
    const groups = [];
    rowsAll.forEach(r => { if (r.group && groups.indexOf(r.group) === -1) groups.push(r.group); });

    mount.innerHTML =
      '<div class="card"><h2>模型发布 Benchmark <span class="muted small">（' + rowsAll.length + ' 条 / ' + models.length + ' 个模型）</span></h2>' +
      '<p class="muted small">各厂商新模型发布（博客 / 模型卡 / 系统卡）中公布的 benchmark 及下载路径。点击行展开全部路径与来源。</p>' +
      '<div class="toolbar">' +
      '<input type="search" id="model-search" placeholder="搜索模型、benchmark、备注…">' +
      '<select id="model-filter"></select>' +
      '<select id="model-group"></select>' +
      '<span class="result-count" id="model-count"></span></div>' +
      '<div id="model-table"></div></div>';

    fillSelect($('#model-filter'), [{ value: '', label: '全部模型' }].concat(models.map(m => ({ value: m, label: m }))));
    fillSelect($('#model-group'), [{ value: '', label: '全部分组' }].concat(groups.map(g => ({ value: g, label: g }))));

    const table = createTable($('#model-table'), {
      pageSize: 50,
      columns: [
        { label: '模型', cls: 'nowrap', render: r => '<span class="badge blue">' + esc(r.model_name) + '</span>' },
        { label: '发布', cls: 'nowrap', render: r => esc(shortDate(r.published_at)) },
        { label: '分组', cls: 'nowrap', render: r => '<span class="muted">' + esc(r.group || '—') + '</span>' },
        { label: 'Benchmark', render: r => '<b>' + esc(r.benchmark) + '</b>' },
        { label: '下载路径', render: r => linksHtml(r.paths, 2) },
        { label: '备注', render: r => esc(truncate(r.note || '', 90)) }
      ],
      detail: r => detailFields([
        { k: 'Benchmark', v: esc(r.benchmark) + ' <span class="muted">(' + esc(r.model_name) + ' · ' + esc(r.group || '—') + ')</span>' },
        { k: '发布时间', v: esc(r.published_at || '—') },
        { k: '官方来源', v: linksHtml((r.official_source || '').match(/https?:\/\/[^\s;<>]+/g) || [], 4), full: true },
        { k: '全部下载路径', v: urlListHtml(r.paths), full: true },
        { k: '备注', v: esc(r.note || '—'), full: true }
      ])
    });

    function render() {
      const q = $('#model-search').value.trim().toLowerCase();
      const mf = $('#model-filter').value;
      const gf = $('#model-group').value;
      const rows = rowsAll.filter(r => {
        if (mf && r.model_name !== mf) return false;
        if (gf && r.group !== gf) return false;
        if (!q) return true;
        return [r.model_name, r.group, r.benchmark, r.note, r.official_source].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      $('#model-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#model-search').addEventListener('input', debounce(render));
    $('#model-filter').addEventListener('change', render);
    $('#model-group').addEventListener('change', render);
    render();
  }

  /* ---------- Ranking ---------- */
  function initRanking() {
    const mount = $('#tab-ranking');
    const rowsAll = D.ranking || [];
    mount.innerHTML =
      '<div class="card"><h2>Benchmark 优先级排名 <span class="muted small">（' + rowsAll.length + ' 个家族）</span></h2>' +
      '<p class="muted small">按模型发布覆盖度、行业提及频次、公开路径质量、能力稀缺性/场景价值综合打分排序。</p>' +
      '<div class="toolbar">' +
      '<input type="search" id="rank-search" placeholder="搜索 benchmark、主题、理由…">' +
      '<select id="rank-tier"></select>' +
      '<span class="result-count" id="rank-count"></span></div>' +
      '<div id="rank-table"></div></div>';

    fillSelect($('#rank-tier'), [{ value: '', label: '全部级别' }, { value: 'P0', label: 'P0 必测核心' }, { value: 'P1', label: 'P1 重点扩展' }, { value: 'P2', label: 'P2 可选/内部' }]);

    const table = createTable($('#rank-table'), {
      pageSize: 50,
      columns: [
        { label: '#', cls: 'nowrap', render: r => '<b>' + r.rank + '</b>' },
        { label: 'Benchmark', render: r => '<b>' + esc(r.benchmark) + '</b>' + '<div class="small muted">' + esc(truncate(r.note || '', 110)) + '</div>' },
        { label: '级别', cls: 'nowrap', render: r => tierBadge(r.tier) },
        { label: '分数', cls: 'nowrap', render: r => esc(r.score) },
        { label: '模型覆盖', cls: 'nowrap', render: r => r.model_count + ' / 6' },
        { label: '行业提及', cls: 'nowrap', render: r => esc(r.vendor_mentions) },
        { label: '主题', cls: 'nowrap', render: r => '<span class="muted small">' + esc(r.theme || '—') + '</span>' },
        { label: '路径', render: r => linksHtml(r.paths, 2) }
      ],
      detail: r => detailFields([
        { k: 'Benchmark', v: '<b>' + esc(r.benchmark) + '</b> ' + tierBadge(r.tier) + ' <span class="muted">分数 ' + esc(r.score) + '</span>' },
        { k: '覆盖模型', v: badgesHtml(r.models, 'blue'), full: true },
        { k: '理由 / 备注', v: esc(r.note || '—'), full: true },
        { k: '全部路径', v: urlListHtml(r.paths), full: true }
      ])
    });

    function render() {
      const q = $('#rank-search').value.trim().toLowerCase();
      const tf = $('#rank-tier').value;
      const rows = rowsAll.filter(r => {
        if (tf && String(r.tier).toUpperCase() !== tf) return false;
        if (!q) return true;
        return [r.benchmark, r.theme, r.note, (r.models || []).join(' ')].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      $('#rank-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#rank-search').addEventListener('input', debounce(render));
    $('#rank-tier').addEventListener('change', render);
    render();
  }

  /* ---------- Registry ---------- */
  function initRegistry() {
    const mount = $('#tab-registry');
    const rowsAll = D.registry || [];
    const cats = [];
    rowsAll.forEach(r => { if (cats.indexOf(r.category) === -1) cats.push(r.category); });
    cats.sort((a, b) => rowsAll.filter(r => r.category === b).length - rowsAll.filter(r => r.category === a).length);
    const catCount = {};
    rowsAll.forEach(r => { catCount[r.category] = (catCount[r.category] || 0) + 1; });

    mount.innerHTML =
      '<div class="card"><h2>Benchmark 注册表 <span class="muted small">（' + rowsAll.length + ' 个实体）</span></h2>' +
      '<p class="muted small">三路来源（HF Daily Papers / GitHub 新建仓库 / 厂商发布）归并出的 benchmark 实体及下载路径。点击行展开全部路径与厂商。</p>' +
      '<div class="toolbar">' +
      '<input type="search" id="reg-search" placeholder="搜索 benchmark 名称、标签、厂商…">' +
      '<select id="reg-cat"></select>' +
      '<select id="reg-resolved"><option value="">全部状态</option><option value="1">已有公开路径</option><option value="0">未解析路径</option></select>' +
      '<select id="reg-sort"><option value="priority">按综合优先级</option><option value="mentions">按厂商提及</option><option value="stars">按 GitHub 星数</option><option value="name">按名称</option></select>' +
      '<span class="result-count" id="reg-count"></span></div>' +
      '<div id="reg-table"></div></div>';

    fillSelect($('#reg-cat'), [{ value: '', label: '全部类别' }].concat(cats.map(k => ({ value: k, label: k + ' (' + catCount[k] + ')' }))));

    const table = createTable($('#reg-table'), {
      pageSize: 50,
      columns: [
        { label: 'Benchmark', render: r => '<b>' + esc(r.name) + '</b>' },
        { label: '类别', cls: 'nowrap', render: r => '<span class="badge">' + esc(r.category) + '</span>' },
        { label: '标签', render: r => (r.tags && r.tags.length) ? '<div class="tag-list">' + r.tags.slice(0, 3).map(t => '<span class="badge blue">' + esc(t) + '</span>').join('') + '</div>' : '<span class="muted">—</span>' },
        { label: '厂商提及', cls: 'nowrap', render: r => esc(r.vendor_mentions) },
        { label: 'GitHub★', cls: 'nowrap', render: r => r.github_stars_max ? esc(fmtNum(r.github_stars_max)) : '<span class="muted">—</span>' },
        { label: 'HF▲', cls: 'nowrap', render: r => r.hf_upvotes_max ? esc(fmtNum(r.hf_upvotes_max)) : '<span class="muted">—</span>' },
        { label: '公开路径', render: r => r.resolved ? linksHtml(r.paths.map(p => p.url), 2) : '<span class="badge red">未解析</span>' },
        { label: '优先级分', cls: 'nowrap', render: r => esc(r.priority) }
      ],
      detail: r => detailFields([
        { k: '名称 / 类别', v: '<b>' + esc(r.name) + '</b> <span class="badge">' + esc(r.category) + '</span> ' + (r.resolved ? '<span class="badge green">已有公开路径</span>' : '<span class="badge red">未解析</span>') },
        { k: '厂商提及次数', v: esc(r.vendor_mentions) + (r.vendors && r.vendors.length ? '（' + esc(r.vendors.join(' / ')) + '）' : '') },
        { k: '综合优先级分', v: esc(r.priority) },
        { k: '标签', v: badgesHtml(r.tags, 'blue') },
        { k: '全部路径（' + r.paths.length + '）', v: r.paths.length ? '<div class="url-list">' + r.paths.map(p => '<div><span class="badge">' + esc(p.type || 'link') + '</span> ' + linkHtml(p.url) + ' <span class="muted small">' + esc(p.url) + '</span></div>').join('') + '</div>' : '<span class="muted">—</span>', full: true }
      ])
    });

    function render() {
      const q = $('#reg-search').value.trim().toLowerCase();
      const cf = $('#reg-cat').value;
      const rf = $('#reg-resolved').value;
      const sort = $('#reg-sort').value;
      let rows = rowsAll.filter(r => {
        if (cf && r.category !== cf) return false;
        if (rf === '1' && !r.resolved) return false;
        if (rf === '0' && r.resolved) return false;
        if (!q) return true;
        return [r.name, r.category, (r.tags || []).join(' '), (r.vendors || []).join(' ')].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      if (sort === 'mentions') rows = rows.slice().sort((a, b) => b.vendor_mentions - a.vendor_mentions || b.priority - a.priority);
      else if (sort === 'stars') rows = rows.slice().sort((a, b) => b.github_stars_max - a.github_stars_max || b.priority - a.priority);
      else if (sort === 'name') rows = rows.slice().sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
      $('#reg-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#reg-search').addEventListener('input', debounce(render));
    $('#reg-cat').addEventListener('change', render);
    $('#reg-resolved').addEventListener('change', render);
    $('#reg-sort').addEventListener('change', render);
    render();
  }

  /* ---------- Sources ---------- */
  function initSources() {
    const mount = $('#tab-sources');
    mount.innerHTML = '<div class="card"><div class="subtabs" id="src-subtabs">' +
      '<button data-src="feed" class="active">雷达新发现 (' + (D.feed || []).length + ')</button>' +
      '<button data-src="hf">HF Daily Papers (' + (D.hf || []).length + ')</button>' +
      '<button data-src="github">GitHub 新建仓库 (' + (D.github || []).length + ')</button>' +
      '<button data-src="vendor">厂商提及 (' + (D.vendor || []).length + ')</button>' +
      '</div><div id="src-body"></div></div>';

    const body = $('#src-body');
    let current = 'feed';
    const renderers = { feed: renderFeed, hf: renderHf, github: renderGithub, vendor: renderVendor };

    $('#src-subtabs').addEventListener('click', e => {
      const b = e.target.closest('button[data-src]');
      if (!b) return;
      current = b.dataset.src;
      mount.querySelectorAll('#src-subtabs button').forEach(x => x.classList.toggle('active', x === b));
      renderers[current](body);
    });
    renderers[current](body);
  }

  function renderFeed(body) {
    const rowsAll = D.feed || [];
    body.innerHTML = '<p class="muted small">monitor_agent 最近一次巡检新发现的 benchmark（HF Daily Papers 新论文 + GitHub 新建仓库）。</p>' +
      '<div class="toolbar"><input type="search" id="feed-search" placeholder="搜索 benchmark、标题、类别…">' +
      '<select id="feed-src"></select><span class="result-count" id="feed-count"></span></div><div id="feed-table"></div>';
    fillSelect($('#feed-src'), [{ value: '', label: '全部来源' }, { value: 'hf_daily_papers', label: 'HF Daily Papers' }, { value: 'github_new_repo', label: 'GitHub 新建仓库' }]);
    const table = createTable($('#feed-table'), {
      pageSize: 50,
      columns: [
        { label: '日期', cls: 'nowrap', render: r => esc(shortDate(r.date)) },
        { label: '来源', cls: 'nowrap', render: r => '<span class="badge ' + (r.source === 'hf_daily_papers' ? 'blue' : 'green') + '">' + esc(r.source || '—') + '</span>' },
        { label: 'Benchmark', render: r => '<b>' + esc(r.benchmark || '—') + '</b>' },
        { label: '说明', render: r => esc(truncate(r.title || '', 110)) },
        { label: '类别', cls: 'nowrap', render: r => '<span class="badge">' + esc(r.category || '—') + '</span>' },
        { label: '信号', cls: 'nowrap', render: r => r.upvotes ? 'HF▲' + esc(r.upvotes) : (r.stars ? 'GitHub★' + esc(r.stars) : '<span class="muted">—</span>') },
        { label: '路径', render: r => linksHtml(r.paths || [], 2) }
      ],
      detail: r => detailFields([
        { k: '标题', v: esc(r.title || '—'), full: true },
        { k: '标签', v: badgesHtml(r.tags || [], 'blue') },
        { k: '发现时间', v: esc(r.discovered_at || '—') },
        { k: '全部路径', v: urlListHtml(r.paths || []), full: true }
      ])
    });
    function render() {
      const q = $('#feed-search').value.trim().toLowerCase();
      const sf = $('#feed-src').value;
      const rows = rowsAll.filter(r => {
        if (sf && r.source !== sf) return false;
        if (!q) return true;
        return [r.benchmark, r.title, r.category, (r.tags || []).join(' ')].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      $('#feed-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#feed-search').addEventListener('input', debounce(render));
    $('#feed-src').addEventListener('change', render);
    render();
  }

  function renderHf(body) {
    const rowsAll = D.hf || [];
    const cats = [];
    rowsAll.forEach(r => { if (r.category && cats.indexOf(r.category) === -1) cats.push(r.category); });
    body.innerHTML = '<p class="muted small">HF Daily Papers 中筛出的 benchmark 论文（2026-06-22 ~ 2026-12-21）。</p>' +
      '<div class="toolbar"><input type="search" id="hf-search" placeholder="搜索名称、标题、标签…">' +
      '<select id="hf-cat"></select><select id="hf-scope"><option value="">全部</option><option value="1">仅核心 in_scope</option></select>' +
      '<select id="hf-sort"><option value="date">最近发表</option><option value="upvotes">最高 upvotes</option><option value="stars">最高 GitHub stars</option></select>' +
      '<span class="result-count" id="hf-count"></span></div><div id="hf-table"></div>';
    fillSelect($('#hf-cat'), [{ value: '', label: '全部类别' }].concat(cats.map(k => ({ value: k, label: k }))));
    const table = createTable($('#hf-table'), {
      pageSize: 50,
      columns: [
        { label: '日期', cls: 'nowrap', render: r => esc(shortDate(r.published_at)) },
        { label: 'Benchmark / 标题', cls: 'title-cell', render: r => '<div class="t">' + (r.paper_url ? '<a href="' + esc(r.paper_url) + '" target="_blank" rel="noopener">' + esc(r.short_name || r.title) + '</a>' : esc(r.short_name || r.title)) + '</div><div class="d">' + esc(truncate(r.title || '', 140)) + '</div>' },
        { label: '类别', cls: 'nowrap', render: r => '<span class="badge">' + esc(r.category || '—') + '</span>' + (r.in_scope ? ' <span class="badge green">核心</span>' : '') },
        { label: 'HF▲', cls: 'nowrap', render: r => esc(r.upvotes) },
        { label: 'GitHub★', cls: 'nowrap', render: r => r.github_stars ? esc(fmtNum(r.github_stars)) : '<span class="muted">—</span>' },
        { label: '路径', render: r => linksHtml(r.paths, 2) }
      ],
      detail: r => detailFields([
        { k: '标题', v: esc(r.title || '—'), full: true },
        { k: '标签', v: esc(r.tags || '—') },
        { k: 'Paper ID', v: esc(r.paper_id || '—') },
        { k: '全部路径', v: urlListHtml(r.paths.concat(r.paper_url ? [r.paper_url] : [])), full: true }
      ])
    });
    function render() {
      const q = $('#hf-search').value.trim().toLowerCase();
      const cf = $('#hf-cat').value;
      const sc = $('#hf-scope').value;
      const sort = $('#hf-sort').value;
      let rows = rowsAll.filter(r => {
        if (cf && r.category !== cf) return false;
        if (sc === '1' && !r.in_scope) return false;
        if (!q) return true;
        return [r.short_name, r.title, r.tags, r.paper_id].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      if (sort === 'upvotes') rows = rows.slice().sort((a, b) => b.upvotes - a.upvotes);
      else if (sort === 'stars') rows = rows.slice().sort((a, b) => b.github_stars - a.github_stars);
      else rows = rows.slice().sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));
      $('#hf-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#hf-search').addEventListener('input', debounce(render));
    $('#hf-cat').addEventListener('change', render);
    $('#hf-scope').addEventListener('change', render);
    $('#hf-sort').addEventListener('change', render);
    render();
  }

  function renderGithub(body) {
    const rowsAll = D.github || [];
    body.innerHTML = '<p class="muted small">GitHub 新建 benchmark 仓库（含 stars / stars per day）。</p>' +
      '<div class="toolbar"><input type="search" id="gh-search" placeholder="搜索仓库名、描述、语言…">' +
      '<select id="gh-cat"></select><select id="gh-sort"><option value="stars">按 stars</option><option value="spd">按 stars/day</option><option value="date">按创建时间</option></select>' +
      '<span class="result-count" id="gh-count"></span></div><div id="gh-table"></div>';
    const cats = [];
    rowsAll.forEach(r => { if (r.category && cats.indexOf(r.category) === -1) cats.push(r.category); });
    fillSelect($('#gh-cat'), [{ value: '', label: '全部类别' }].concat(cats.map(k => ({ value: k, label: k }))));
    const table = createTable($('#gh-table'), {
      pageSize: 50,
      columns: [
        { label: '仓库', render: r => '<a href="' + esc(r.url) + '" target="_blank" rel="noopener"><b>' + esc(r.full_name) + '</b></a><div class="small muted">' + esc(truncate(r.description || '', 110)) + '</div>' },
        { label: '类别', cls: 'nowrap', render: r => '<span class="badge">' + esc(r.category || '—') + '</span>' + (r.in_scope ? ' <span class="badge green">核心</span>' : '') },
        { label: '★', cls: 'nowrap', render: r => esc(fmtNum(r.stars)) },
        { label: '★/天', cls: 'nowrap', render: r => esc(r.stars_per_day) },
        { label: '语言', cls: 'nowrap', render: r => esc(r.language || '—') },
        { label: '创建时间', cls: 'nowrap', render: r => esc(shortDate(r.created_at)) }
      ],
      detail: r => detailFields([
        { k: '描述', v: esc(r.description || '—'), full: true },
        { k: '标签 / 查询词', v: esc(r.tags || '—') + ' / ' + esc(r.queries || '—'), full: true },
        { k: '链接', v: urlListHtml([r.url, r.homepage].filter(Boolean)), full: true }
      ])
    });
    function render() {
      const q = $('#gh-search').value.trim().toLowerCase();
      const cf = $('#gh-cat').value;
      const sort = $('#gh-sort').value;
      let rows = rowsAll.filter(r => {
        if (cf && r.category !== cf) return false;
        if (!q) return true;
        return [r.full_name, r.description, r.language, r.tags, r.queries].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      if (sort === 'spd') rows = rows.slice().sort((a, b) => b.stars_per_day - a.stars_per_day);
      else if (sort === 'date') rows = rows.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      else rows = rows.slice().sort((a, b) => b.stars - a.stars);
      $('#gh-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#gh-search').addEventListener('input', debounce(render));
    $('#gh-cat').addEventListener('change', render);
    $('#gh-sort').addEventListener('change', render);
    render();
  }

  function renderVendor(body) {
    const rowsAll = D.vendor || [];
    const vendors = [];
    rowsAll.forEach(r => { if (r.vendor && vendors.indexOf(r.vendor) === -1) vendors.push(r.vendor); });
    body.innerHTML = '<p class="muted small">厂商模型卡 / 博客 / 系统卡中的 benchmark 提及（含别名与内部评测标记）。</p>' +
      '<div class="toolbar"><input type="search" id="ven-search" placeholder="搜索厂商、来源、benchmark…">' +
      '<select id="ven-vendor"></select><select id="ven-internal"><option value="">全部</option><option value="0">仅公开</option><option value="1">仅内部</option></select>' +
      '<span class="result-count" id="ven-count"></span></div><div id="ven-table"></div>';
    fillSelect($('#ven-vendor'), [{ value: '', label: '全部厂商' }].concat(vendors.map(v => ({ value: v, label: v }))));
    const table = createTable($('#ven-table'), {
      pageSize: 50,
      columns: [
        { label: '厂商', cls: 'nowrap', render: r => '<span class="badge purple">' + esc(r.vendor) + '</span>' },
        { label: '来源', render: r => '<a href="' + esc(r.source_url) + '" target="_blank" rel="noopener">' + esc(r.source_title || '—') + '</a><div class="small muted">' + esc(r.source_type || '') + '</div>' },
        { label: 'Benchmark', render: r => '<b>' + esc(r.benchmark) + '</b>' + (r.is_internal ? ' <span class="badge red">内部</span>' : '') },
        { label: '下载链接', render: r => linksHtml(r.links, 2) }
      ],
      detail: r => detailFields([
        { k: 'Benchmark / 基础名', v: esc(r.benchmark) + ' / ' + esc(r.base_name || '—') },
        { k: '别名', v: esc(r.aliases || '—') },
        { k: '来源', v: linkHtml(r.source_url) + ' <span class="muted">' + esc(r.source_type || '') + '</span>' },
        { k: '下载链接', v: urlListHtml(r.links), full: true }
      ])
    });
    function render() {
      const q = $('#ven-search').value.trim().toLowerCase();
      const vf = $('#ven-vendor').value;
      const inf = $('#ven-internal').value;
      const rows = rowsAll.filter(r => {
        if (vf && r.vendor !== vf) return false;
        if (inf === '1' && !r.is_internal) return false;
        if (inf === '0' && r.is_internal) return false;
        if (!q) return true;
        return [r.vendor, r.source_title, r.benchmark, r.base_name, r.aliases].join(' ').toLowerCase().indexOf(q) !== -1;
      });
      $('#ven-count').textContent = '匹配 ' + rows.length + ' / ' + rowsAll.length + ' 条';
      table.setRows(rows);
    }
    $('#ven-search').addEventListener('input', debounce(render));
    $('#ven-vendor').addEventListener('change', render);
    $('#ven-internal').addEventListener('change', render);
    render();
  }

  /* ---------- Init ---------- */
  function init() {
    const meta = $('#topMeta');
    if (meta) {
      meta.innerHTML = '数据快照：' + esc(fmtDateTime(META.generated_at)) + '<br>' +
        '非Benchmark ' + fmtNum(c.tasks || 0) + ' · 发布Benchmark ' + fmtNum(c.models_rows || 0) + ' · 注册表 ' + fmtNum(c.registry || 0);
    }
    buildNav();
    renderOverview();
    initTasks();
    initModels();
    initRanking();
    initRegistry();
    initSources();
    const hash = (location.hash || '').replace('#', '');
    go(TABS.some(t => t.id === hash) ? hash : 'overview');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
