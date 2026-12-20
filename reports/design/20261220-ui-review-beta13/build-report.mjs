import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.dirname(fileURLToPath(import.meta.url))
const {meta,issues,top10}=await import('./review-data.mjs')
const ORIG=path.join(root,'originals'), ANN=path.join(root,'annotated')
await mkdir(ANN,{recursive:true})
const stateFor=name=>{
 if(/shop-funded|shop-entry-collapsed|collection-owned-grid/.test(name))return '临时测试态'
 if(/quiz-feedback/.test(name))return '真实答题后'
 if(/achievements-430/.test(name))return '首次进入·庆祝层'
 if(/achievements-wall|achievements-series/.test(name))return '真实答题后·庆祝层已关闭'
 if(/collection-detail-owned|collection-detail-live3d/.test(name))return '临时兑换已获得'
 if(/collection-grid-375/.test(name))return '真实答题后·收藏未获得'
 if(/home-375|profile-375|achievements-375|companion-375/.test(name))return '真实答题后进度'
 if(/tryon/.test(name))return '真实试穿1件'
 if(/search/.test(name))return '真实搜索“冠”'
 return '初始/未获得态'
}
if(process.argv.includes('--data-only')){
 await writeFile(path.join(root,'review-export.json'),JSON.stringify({meta,issues,top10,stateFor:Object.fromEntries(issues.map(i=>[i.shot,stateFor(i.shot)]))},null,2))
 console.log('Exported review data for Pillow')
 process.exit(0)
}
const imageInfo=JSON.parse(await readFile(path.join(root,'image-info.json'),'utf8'))

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const inline=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>')
const levels=['P0','P1','P2','P3']
const counts=Object.fromEntries(levels.map(l=>[l,issues.filter(x=>x.level===l).length]))
const pages=[...new Set(issues.map(x=>x.page.split('/')[0].replace('收藏详情','收藏页').replace('答题页','答题页')))]
const groups=[
 {name:'首页 / 伙伴',ids:['H01','H02','H03','H04','C01','C02','C03']},
 {name:'试穿衣橱',ids:issues.filter(x=>x.id.startsWith('W')).map(x=>x.id)},
 {name:'金币商店',ids:issues.filter(x=>x.id.startsWith('S')).map(x=>x.id)},
 {name:'答题页',ids:issues.filter(x=>x.id.startsWith('Q')).map(x=>x.id)},
 {name:'收藏页与详情',ids:issues.filter(x=>x.id.startsWith('K')).map(x=>x.id)},
 {name:'成就页',ids:issues.filter(x=>x.id.startsWith('A')).map(x=>x.id)},
 {name:'个人 / 关于 / 更新',ids:issues.filter(x=>/^P|^U/.test(x.id)).map(x=>x.id)},
 {name:'跨页一致性',ids:issues.filter(x=>x.id.startsWith('X')).map(x=>x.id)}
]
const issueById=Object.fromEntries(issues.map(x=>[x.id,x]))
const topHtml=top10.map(t=>`<article class="top-item"><div class="top-no">${String(t.n).padStart(2,'0')}</div><div class="top-main"><h3>${esc(t.title)}</h3><div class="refs">${t.issues.map(id=>`<a href="#${id}" class="ref ${issueById[id].level}">${id}</a>`).join('')}</div><p>${esc(t.action)}</p><p class="accept"><b>验收</b>${esc(t.acceptance)}</p></div></article>`).join('')
function issueCard(i){
 const original=`originals/${i.shot}.png`
 const extra=(i.extraShots||[]).map(s=>`<a class="original-link" href="originals/${s}.png" target="_blank" rel="noopener">辅助原图：${s}.png ↗</a>`).join('')
 return `<article class="issue" id="${i.id}" data-level="${i.level}" data-page="${esc(i.page)}">
  <header class="issue-head"><a class="issue-id" href="#${i.id}">${i.id}</a><span class="badge ${i.level}">${i.level}</span><span class="issue-page">${esc(i.page)}</span><h3>${esc(i.title)}</h3></header>
  <div class="issue-grid">
   <a class="shot-link" href="annotated/${i.id}.png" target="_blank" rel="noopener"><img src="annotated/${i.id}.png" alt="${i.id} ${esc(i.title)}标注截图" loading="lazy"><span class="zoom">点开标注图 ↗</span></a>
   <div class="issue-copy">
    <p class="state-line"><span>证据：${esc(stateFor(i.shot))}</span><a href="${original}" target="_blank" rel="noopener">无标注原图 ↗</a></p>
    <section><h4>问题 / 影响</h4><p>${inline(i.problem)}</p></section>
    <section class="before"><h4>改前 · 实测或可见状态</h4><p>${inline(i.before)}</p></section>
    <section class="after"><h4>改后 · 建议规格（非已实现）</h4><p>${inline(i.after)}</p></section>
    <section><h4>对孩子的影响</h4><p>${inline(i.impact)}</p></section>
    ${extra}
   </div>
  </div>
 </article>`
}
const nav=groups.map((g,i)=>`<a href="#group-${i}">${esc(g.name)}<span>${g.ids.length}</span></a>`).join('')
const bodyGroups=groups.map((g,gi)=>`<section class="page-group" id="group-${gi}"><div class="group-heading"><p>PAGE REVIEW ${String(gi+1).padStart(2,'0')}</p><h2>${esc(g.name)}</h2><span>${g.ids.length} 条</span></div>${g.ids.map(id=>issueCard(issueById[id])).join('')}</section>`).join('')
const originals=(await readdir(ORIG)).filter(f=>f.endsWith('.png')).sort()
const gallery=originals.map(f=>{const base=f.replace(/\.png$/,'');const info=imageInfo[base]||{state:stateFor(base)};return `<a class="gallery-item" href="originals/${f}" target="_blank" rel="noopener"><img src="originals/${f}" alt="${base}" loading="lazy"><span>${base}</span><small>${esc(info.state)}</small></a>`}).join('')
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星芽 beta.13 · UI 审美审查</title>
<style>
:root{--ink:#20242d;--muted:#687080;--line:#e5e8ef;--paper:#f4f5f8;--card:#fff;--purple:#5865d8;--p0:#dc2626;--p1:#ea580c;--p2:#2563eb;--p3:#6b7280;--green:#16755b;--amber:#9a5b0b}*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:20px}body{margin:0;background:var(--paper);color:var(--ink);font-family:"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif;font-size:15px;line-height:1.75}a{color:inherit}code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.9em;background:#eef0f6;padding:1px 5px;border-radius:5px}.wrap{max-width:1240px;margin:auto;padding:0 32px}.hero{background:#1f2433;color:white;padding:64px 0 44px;position:relative;overflow:hidden}.hero:after{content:"";position:absolute;width:540px;height:540px;border:1px solid #ffffff16;border-radius:50%;right:-160px;top:-250px;box-shadow:0 0 0 80px #ffffff05,0 0 0 160px #ffffff04}.eyebrow{font-size:12px;letter-spacing:.18em;color:#b8c0ff;font-weight:700}.hero h1{font-size:42px;line-height:1.25;letter-spacing:-.03em;margin:16px 0 14px;max-width:850px}.hero .lede{max-width:820px;color:#d5d9e7;font-size:17px;margin:0}.hero-meta{display:flex;gap:10px;flex-wrap:wrap;margin-top:26px}.pill{border:1px solid #ffffff26;background:#ffffff0a;border-radius:999px;padding:5px 12px;font-size:12px;color:#e7e9f2}.stats{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-top:34px;position:relative;z-index:1}.stat{background:#ffffff0b;border:1px solid #ffffff16;border-radius:14px;padding:14px 16px}.stat b{display:block;font-size:28px;line-height:1.2}.stat span{font-size:12px;color:#bcc3d5}.stat.p0 b{color:#fca5a5}.stat.p1 b{color:#fdba74}.stat.p2 b{color:#93c5fd}.notice{margin:26px 0 0;background:#fff8e8;border:1px solid #efdcae;border-left:4px solid #c77b16;border-radius:12px;padding:18px 22px}.notice h2{font-size:16px;margin:0 0 6px}.notice p{margin:4px 0;color:#654b24;font-size:13px}.layout{display:grid;grid-template-columns:210px minmax(0,1fr);gap:34px;padding:34px 0 70px}.toc{position:sticky;top:20px;align-self:start}.toc strong{display:block;font-size:12px;color:#8a91a0;letter-spacing:.12em;margin:0 0 10px 12px}.toc a{display:flex;justify-content:space-between;text-decoration:none;padding:8px 12px;border-radius:9px;color:#596173;font-size:13px}.toc a:hover{background:#e9ecf5;color:#3340a4}.toc a span{color:#9aa1af}.toc .toc-tools{margin-top:18px;border-top:1px solid var(--line);padding-top:16px}.toc .toc-tools a{color:var(--purple)}.content{min-width:0}.section-title{font-size:30px;line-height:1.35;margin:8px 0 8px}.section-sub{color:var(--muted);margin:0 0 24px}.top-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.top-item{background:white;border:1px solid var(--line);border-radius:16px;padding:18px;display:flex;gap:14px}.top-no{font-size:12px;font-weight:800;color:var(--purple);border:1px solid #dfe3fa;background:#f1f3ff;border-radius:9px;height:30px;min-width:30px;display:grid;place-items:center}.top-main{min-width:0}.top-main h3{font-size:16px;line-height:1.45;margin:2px 0 8px}.refs{display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px}.ref{text-decoration:none;font:700 11px ui-monospace,monospace;border-radius:5px;padding:1px 6px;background:#f1f3f7}.ref.P1{color:var(--p1);background:#fff3e9}.ref.P2{color:var(--p2);background:#edf3ff}.top-main p{font-size:13px;color:#51596a;margin:6px 0}.top-main .accept{color:#17634e;background:#eff9f5;border-radius:8px;padding:8px 10px}.accept b{margin-right:6px}.principles{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:26px 0}.principle{background:#1f2433;color:#e8eaf1;border-radius:14px;padding:18px}.principle b{color:#b8c0ff;font-size:12px;letter-spacing:.08em}.principle p{margin:8px 0 0;font-size:13px}.token-table{width:100%;border-collapse:collapse;background:white;border-radius:14px;overflow:hidden;font-size:13px}.token-table th,.token-table td{text-align:left;padding:12px 16px;border-bottom:1px solid var(--line);vertical-align:top}.token-table th{background:#eef0f6;font-size:12px;color:#626a7b}.good{background:#edf8f3;border:1px solid #d2ebdf;border-radius:16px;padding:22px;margin:28px 0}.good h3{margin:0 0 10px;color:#17634e}.good ul{margin:0;padding-left:20px}.good li{margin:6px 0}.group-heading{display:flex;align-items:baseline;gap:12px;border-top:1px solid #d9dde6;padding-top:42px;margin:44px 0 18px;scroll-margin-top:20px}.group-heading p{display:none}.group-heading h2{font-size:25px;margin:0}.group-heading>span{color:#8b93a2;font-size:13px}.issue{background:var(--card);border:1px solid var(--line);border-radius:20px;margin:0 0 24px;overflow:hidden;scroll-margin-top:18px;box-shadow:0 3px 14px #26304704}.issue:target{outline:3px solid #aab4ff;outline-offset:2px}.issue-head{padding:22px 24px 16px;border-bottom:1px solid #eef0f4;position:relative}.issue-id{font:800 13px ui-monospace,monospace;text-decoration:none;color:#4d58b8;margin-right:8px}.badge{display:inline-block;border-radius:6px;font-size:11px;font-weight:800;padding:1px 7px;vertical-align:1px}.badge.P0{color:var(--p0);background:#fef2f2}.badge.P1{color:var(--p1);background:#fff4eb}.badge.P2{color:var(--p2);background:#eff5ff}.badge.P3{color:var(--p3);background:#f1f3f5}.issue-page{color:#8b93a2;font-size:12px;margin-left:10px}.issue-head h3{font-size:20px;line-height:1.5;margin:10px 0 0;letter-spacing:-.01em}.issue-grid{display:grid;grid-template-columns:minmax(260px,400px) minmax(0,1fr)}.shot-link{display:block;background:#e9ecf2;padding:18px;text-align:center;text-decoration:none;border-right:1px solid var(--line)}.shot-link img{display:block;width:100%;height:auto;border-radius:8px;box-shadow:0 8px 28px #2530471c}.zoom{display:inline-block;margin-top:12px;color:#5360ba;font-size:12px}.issue-copy{padding:20px 24px}.issue-copy section{margin:0 0 16px}.issue-copy h4{font-size:11px;letter-spacing:.1em;color:#8b93a2;margin:0 0 4px}.issue-copy p{margin:0;font-size:14px;line-height:1.8}.issue-copy .before{background:#f7f8fa;border-radius:10px;padding:12px 14px}.issue-copy .after{background:#f0f3ff;border-left:3px solid #7180e6;border-radius:0 10px 10px 0;padding:12px 14px}.issue-copy .after h4{color:#5360ba}.state-line{display:flex;justify-content:space-between;gap:10px;font-size:11px!important;color:#8b93a2;margin-bottom:16px!important}.state-line a{color:#5360ba;white-space:nowrap}.original-link{display:inline-block;font-size:12px;color:#5360ba;margin:4px 12px 0 0}.gallery{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.gallery-item{background:white;border:1px solid var(--line);border-radius:12px;overflow:hidden;text-decoration:none;padding:10px}.gallery-item img{width:100%;height:280px;object-fit:cover;object-position:top;display:block;background:#e9ecf2;border-radius:6px}.gallery-item span{display:block;font:11px ui-monospace,monospace;margin-top:8px;word-break:break-all}.gallery-item small{color:#8b93a2;font-size:11px}.footer{background:#1f2433;color:#bcc3d5;padding:28px 0;font-size:12px}.filter-bar{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 0}.filter-bar button{border:1px solid #d8ddea;background:white;color:#5b6475;border-radius:999px;padding:6px 13px;cursor:pointer;font:inherit;font-size:12px}.filter-bar button.active{background:#303b91;color:white;border-color:#303b91}.empty-filter{display:none;background:white;padding:20px;border-radius:12px;color:#6b7280}.checklist li{margin:8px 0}.small{font-size:12px;color:var(--muted)}
@media(max-width:1050px){.layout{grid-template-columns:1fr}.toc{position:static;display:flex;gap:6px;flex-wrap:wrap}.toc strong,.toc-tools{display:none}.toc a{background:white;border:1px solid var(--line)}.top-grid{grid-template-columns:1fr}.issue-grid{grid-template-columns:320px 1fr}.gallery{grid-template-columns:repeat(3,1fr)}}
@media(max-width:760px){.wrap{padding:0 18px}.hero{padding:42px 0 30px}.hero h1{font-size:31px}.stats{grid-template-columns:repeat(3,1fr)}.layout{padding-top:20px}.issue-grid{grid-template-columns:1fr}.shot-link{border-right:0;border-bottom:1px solid var(--line);padding:14px}.shot-link img{max-height:760px;object-fit:contain}.issue-head{padding:18px}.issue-head h3{font-size:18px}.issue-copy{padding:18px}.principles{grid-template-columns:1fr}.gallery{grid-template-columns:repeat(2,1fr)}.gallery-item img{height:230px}.state-line{flex-direction:column}.token-table{display:block;overflow-x:auto}}
@media print{.hero{background:white;color:black;padding:20px 0}.hero .lede,.stat span{color:#555}.stat{border-color:#ddd}.stat b{color:#222}.pill{color:#333;border-color:#ccc}.toc,.filter-bar,.zoom{display:none}.layout{display:block}.issue{break-inside:avoid;box-shadow:none}.shot-link{max-width:360px}.top-item{break-inside:avoid}body{background:white}.issue-copy p{font-size:12px}.group-heading{break-after:avoid}}
</style></head><body>
<header class="hero"><div class="wrap"><div class="eyebrow">DESIGN REVIEW · ACTUAL H5 BUILD</div><h1>星芽 beta.13<br>全页面 UI 审美审查</h1><p class="lede">只评实际界面，不改业务代码。以儿童能否一眼读懂、戴上是否像长在身上为尺度；所有建议均给出具体数值与验收条件。</p><div class="hero-meta"><span class="pill">430×932 / 375×812</span><span class="pill">DPR2 原图</span><span class="pill">39 条问题 · 10 个优先修复包</span><span class="pill">2026-12-20</span></div><div class="stats"><div class="stat p0"><b>${counts.P0}</b><span>P0 阻断审美</span></div><div class="stat p1"><b>${counts.P1}</b><span>P1 应改</span></div><div class="stat p2"><b>${counts.P2}</b><span>P2 打磨</span></div><div class="stat"><b>${counts.P3}</b><span>P3 可选</span></div><div class="stat"><b>${originals.length}</b><span>无标注原图</span></div></div></div></header>
<main class="wrap">
 <section class="notice"><h2>先核对版本：归档名与包内版本不是同一标识</h2><p>归档 <code>${esc(meta.archive)}</code>，文件名/commit 为 <b>${esc(meta.expectedCommit)}</b>；但 <code>version.json</code> 与关于页实际为 <b>${esc(meta.buildVersion)}</b>、题库/构建哈希 <code>${esc(meta.buildHash)}</code>。本报告不把二者当作同一 commit。</p><p>SHA256 <code>${esc(meta.sha256)}</code> · ${meta.archiveBytes.toLocaleString()} B · 指定归档已逐字节核验。</p></section>
 <section style="margin-top:34px" id="top10"><p class="eyebrow" style="color:#6571cf">FIRST 10</p><h2 class="section-title">先做这 10 条</h2><p class="section-sub">按“一次可交付的修复包”合并关联问题；每条都有可检查的验收结果。 <a href="top-10.html" style="color:#5360ba">打开独立清单 ↗</a></p><div class="top-grid">${topHtml}</div></section>
 <section id="tokens"><h2 class="section-title" style="margin-top:46px">建议统一的基础 token</h2><p class="section-sub">不是另起一套视觉，而是把现有紫、纸白、金色藏品和星芽 3D 资产收拢成稳定规则。</p><div class="principles"><div class="principle"><b>ONE PRIMARY ACTION</b><p>每屏只保留一个品牌紫主行动；金币购买用琥珀，不再让浅黄购买按钮与主 CTA 竞争。</p></div><div class="principle"><b>READABLE FIRST</b><p>关键条件、价格、剩余数量不低于 12–13px；非关键标签最低 11px，不能用 9px 塞下长句。</p></div><div class="principle"><b>STATE WITHOUT SHOUTING</b><p>禁用保留原因；0 条不用红告警；红=错误/待处理，绿=正确/已获得，金=稀有/即将完成。</p></div></div>
 <table class="token-table"><thead><tr><th>元素</th><th>建议值</th><th>备注</th></tr></thead><tbody>
 <tr><td>字号</td><td>11 / 13 / 15 / 17 / 20 / 26px</td><td>以 375px 设计宽为基准，约 22 / 26 / 30 / 34 / 40 / 52rpx；430px 屏按 rpx 自然放大。页面主标题可 20–23px，儿童关键正文≥13px。</td></tr>
 <tr><td>圆角</td><td>8–10 / 12 / 18 / 24 / 999px</td><td>控件 / 小卡 / 内容大卡 / 弹层 / 标签；不再并存 6.88、9.17、13.76、18.35 等连续近似值。</td></tr>
 <tr><td>边框与阴影</td><td><code>1px solid #E9ECF2</code><br><code>0 2px 8px rgba(31,41,55,.05)</code></td><td>同一层级以一种为主，避免有的卡靠线、有的卡靠投影。</td></tr>
 <tr><td>文字</td><td>主 #20242D · 次 #596173 · 弱 #6B7280</td><td>白底上 #6B7280 约 4.83:1；#9CA3AF 仅约 2.54:1，不用于关键状态。</td></tr>
 <tr><td>底部操作区</td><td><code>padding:10px 20px calc(10px + env(safe-area-inset-bottom))</code></td><td>内容预留约 84px + 安全区；tab 页另加 tabBar。必须真机复核。</td></tr>
 <tr><td>图标槽</td><td>功能 24×24px；商品/成就 40×40px</td><td>同类使用同一线性/面性语言；emoji 不与定制3D物件无规则混排。</td></tr>
 </tbody></table></section>
 <section class="good"><h3>已经成立、应保留的部分</h3><ul><li><b>星芽与藏品 3D 资产：</b>角色轮廓、帽饰和青铜爵已有辨识度，方向不是换成扁平贴图，而是提升舞台、贴合与状态提示。</li><li><b>收藏五列小厚卡：</b>密度适合100件收藏，纸壳层次和品质色有收藏感；只需修文字层级与锁定泄密，不必推翻网格。</li><li><b>成就庆祝层：</b>深色底 + 金色徽章有仪式感；保留视觉，改多枚领取节奏。</li><li><b>答题反馈与知识卡联动：</b>对错后可直接看解析、定位本课易错点，学习闭环完整；减少冗余红色和布局跳动即可。</li><li><b>关于页署名与内容信息：</b>题库、知识卡数量和音乐授权完整，应保留；只需把诊断信息折叠到合适层级。</li></ul></section>
 <section id="scope"><h2 class="section-title">覆盖范围与证据边界</h2><ul class="checklist">${meta.caveats.map(c=>`<li>${esc(c)}</li>`).join('')}<li>实际覆盖：首页、伙伴、衣橱收起/展开/搜索/试穿、商店0币/1280测试币、答题剧情/未答/反馈、收藏网格/锁定详情/已获得详情/实时3D、成就庆祝层/总览/系列、个人/关于、更新。</li><li>未把旧分支、旧设计稿或此前的收藏改版方案当作本次实现；旧稿没有进入证据链。</li><li>专项核查后不单列问题：首页右上角金币与头像/等级同卡，0 金币清晰且未见遮挡；衣橱分类“一次只展开一类”可用；搜索“冠”能返回4件；商店分组头当前不是折叠控件，已作为锚点不足写入 S02。</li></ul><p class="small">截图状态在每张问题卡和图下注明。坐标框基于对应 CSS 视口（430 或 375），按 DPR2 放大绘制；框只圈出问题区域，不代表组件准确边界。</p></section>
 <div class="layout"><aside class="toc"><strong>逐页问题</strong>${nav}<div class="toc-tools"><a href="#gallery">全部原图索引 ↗</a><a href="REPORT.md">Markdown 版 ↗</a><a href="manifest.json">manifest.json ↗</a></div></aside><div class="content"><div class="filter-bar" id="filters"><button class="active" data-filter="ALL">全部 ${issues.length}</button>${levels.map(l=>`<button data-filter="${l}">${l} ${counts[l]}</button>`).join('')}</div><p class="small" id="filter-status" aria-live="polite"></p>${bodyGroups}<div class="empty-filter" id="empty-filter">当前级别没有问题。</div></div></div>
 <section id="gallery" style="padding-bottom:60px"><h2 class="section-title">全部无标注原图</h2><p class="section-sub">共 ${originals.length} 张，DPR2。点击打开原始 PNG；测试态请以图注为准。</p><div class="gallery">${gallery}</div></section>
</main><footer class="footer"><div class="wrap">星芽 beta.13 UI 审美审查 · 不改 src、不提交、不 push · 报告中的“改后”均为设计建议，不是已落地代码。</div></footer>
<script>
const buttons=[...document.querySelectorAll('[data-filter]')],cards=[...document.querySelectorAll('.issue')],groups=[...document.querySelectorAll('.page-group')],status=document.getElementById('filter-status'),empty=document.getElementById('empty-filter');
buttons.forEach(b=>b.addEventListener('click',()=>{const f=b.dataset.filter;buttons.forEach(x=>x.classList.toggle('active',x===b));let shown=0;cards.forEach(c=>{const show=f==='ALL'||c.dataset.level===f;c.style.display=show?'':'none';if(show)shown++});groups.forEach(g=>{const any=[...g.querySelectorAll('.issue')].some(c=>c.style.display!=='none');g.style.display=any?'':'none'});empty.style.display=shown?'none':'block';status.textContent=f==='ALL'?'显示全部 '+shown+' 条':f+'：显示 '+shown+' 条';}));
</script></body></html>`
await writeFile(path.join(root,'index.html'),html)
const reportCss=html.match(/<style>([\s\S]*?)<\/style>/)[1]
const topPage=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>先做这10条 · 星芽 beta.13</title><style>${reportCss}.top-standalone{padding:42px 0 70px}.top-standalone .top-grid{margin-top:24px}.back-link{color:#5360ba;font-size:13px;text-decoration:none}</style></head><body><header class="hero"><div class="wrap"><div class="eyebrow">XINGYA BETA.13 · PRIORITY 10</div><h1>先做这 10 条</h1><p class="lede">按修复包合并关联问题；编号可回到完整审查查看标注截图、改前实测和具体建议值。</p><div class="hero-meta"><a class="pill" href="index.html#top10" style="text-decoration:none">返回完整报告 ↗</a><a class="pill" href="REPORT.md" style="text-decoration:none">Markdown 清单 ↗</a></div></div></header><main class="wrap top-standalone"><a class="back-link" href="index.html">← 全页面审查</a><div class="top-grid">${topHtml.replaceAll('href="#','href="index.html#')}</div></main></body></html>`
await writeFile(path.join(root,'top-10.html'),topPage)

const md=[]
md.push(`# 星芽 beta.13 全页面 UI 审美审查\n`)
md.push(`> 实测 H5：\`${meta.expectedCommit}\` 归档名；包内 \`${meta.buildVersion}\` / \`${meta.buildHash}\`。未修改 \`src/\`。\n`)
md.push(`- 归档 SHA256：\`${meta.sha256}\`；大小 ${meta.archiveBytes} B。\n- 视口：${meta.viewports}\n- 问题：P0 ${counts.P0} / P1 ${counts.P1} / P2 ${counts.P2} / P3 ${counts.P3}，共 ${issues.length} 条。\n- “改后”均为建议规格，不是已实现效果。坐标为 CSS px，标注图按 DPR2 输出。\n`)
md.push(`## 先做这 10 条\n`)
for(const t of top10)md.push(`${t.n}. **${t.title}**（${t.issues.join(', ')}）  \n   ${t.action}  \n   验收：${t.acceptance}\n`)
md.push(`## 证据边界\n`)
for(const c of meta.caveats)md.push(`- ${c}`)
md.push(`\n## 逐页问题清单\n`)
for(const g of groups){md.push(`\n## ${g.name}\n`);for(const id of g.ids){const i=issueById[id];md.push(`### ${i.id} · ${i.level} · ${i.title}\n`);md.push(`页面：${i.page}；截图状态：${stateFor(i.shot)}。\n`);md.push(`![${i.id} 标注图](annotated/${i.id}.png)\n`);md.push(`[无标注原图](originals/${i.shot}.png)\n`);md.push(`**问题：** ${i.problem}\n`);md.push(`**改前：** ${i.before}\n`);md.push(`**改后建议：** ${i.after}\n`);md.push(`**影响：** ${i.impact}\n`);if(i.extraShots)for(const s of i.extraShots)md.push(`辅助原图：[${s}.png](originals/${s}.png)\n`)}}
md.push(`\n## 做得好的地方\n\n- 星芽与藏品 3D 资产有辨识度，保留并提升舞台，不替换为旧 PNG。\n- 收藏五列小厚卡密度合适，纸壳和品质感成立。\n- 成就庆祝层的深色/金色仪式感应保留。\n- 答题解析和知识卡联动完整。\n- 关于页音乐署名与内容信息完整，不应因折叠诊断信息而删除。\n`)
md.push(`\n## 全部原图\n`)
for(const f of originals)md.push(`- [${f}](originals/${f}) — ${esc(stateFor(f.replace(/\.png$/,'')))}`)
await writeFile(path.join(root,'REPORT.md'),md.join('\n'))
const manifest={meta:{...meta,generatedAt:new Date().toISOString()},counts,top10,issues:issues.map(i=>({...i,state:stateFor(i.shot),annotated:`annotated/${i.id}.png`,original:`originals/${i.shot}.png`,extraOriginals:(i.extraShots||[]).map(s=>`originals/${s}.png`)})),originals:await Promise.all(originals.map(async f=>({file:`originals/${f}`,bytes:(await stat(path.join(ORIG,f))).size,...(imageInfo[f.replace(/\.png$/,'')]||{}),state:stateFor(f.replace(/\.png$/,''))})))}
await writeFile(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2))
console.log(JSON.stringify({issues:issues.length,counts,originals:originals.length,top10:top10.length},null,2))
