# 数据看板网页（web/）

纯静态站点，无外部依赖（无 CDN），可直接复制到任意静态托管（GitHub Pages / 内网 nginx / 对象存储等）。

## 文件

- `index.html` — 页面入口
- `app.js` — 前端逻辑（标签页、搜索、筛选、分页、行展开详情）
- `style.css` — 样式
- `data.js` — 数据快照（`window.SKY_DATA`），由 `scripts/build_web.py` 生成，勿手改

## 更新数据

```bash
python3 /data1/sky_benchmark/scripts/build_web.py
```

数据来源：

- 非 Benchmark 用例：`browser_use_data/*/tasks.json`（hackernews / bilibili / youtube / xiaohongshu / x / zhihu）
- 模型发布 Benchmark：`model_data/index.csv`
- 优先级排名：`model_data/benchmark_ranking.csv`
- Benchmark 注册表：`data/registry.json`
- 雷达新发现：`data/monitor/benchmark_feed.jsonl`
- 来源明细：`hf_daily_papers_benchmarks.csv` / `github_new_benchmarks.csv` / `vendor_benchmarks.csv`

## 部署（当前环境）

- 服务：systemd `sky-benchmark-web.service`，端口 `8080`，目录 `/data1/sky_benchmark/web`
- 自动刷新：`sky-benchmark-web-refresh.timer`，每 30 分钟运行一次 `build_web.py`
- 访问：`http://172.22.50.139:8080/`

```bash
systemctl status sky-benchmark-web.service
systemctl restart sky-benchmark-web.service
systemctl list-timers | grep sky-benchmark
```
