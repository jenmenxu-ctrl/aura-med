<p align="center">
  <img src="assets/repo-banner.svg" alt="AURA 素白医美官网 Banner" width="100%">
</p>

<p align="center">
  <a href="https://jenmenxu-ctrl.github.io/aura-med/"><img src="https://img.shields.io/badge/在线访问-GitHub%20Pages-0F172A?style=flat-square" alt="在线访问"></a>
  <img src="https://img.shields.io/badge/视觉风格-苹果极简素白-475569?style=flat-square" alt="苹果素白风">
  <img src="https://img.shields.io/badge/形态-纯静态%20PWA-0284C7?style=flat-square" alt="PWA">
</p>

<p align="center">
  <b>AURA 素白医美官网</b>：纯静态零后端依赖的医疗美学品牌门户，用克制的瓷白网格与高精度图文讲清每一项服务细节。
</p>

- **官网直达**：https://jenmenxu-ctrl.github.io/aura-med/

---

## 视觉预览

<p align="center">
  <img src="assets/heroes/hero_surgery.webp" alt="AURA 素白医美官网首屏视觉" width="88%">
</p>

---

## 核心特点

- **临床级素白设计体系**：基于 `css/apple.css` 构建，大面积纯白留白与石板灰字体层级，摒弃廉价营销弹窗感。
- **结构化数据驱动**：项目清单与实景照片全部抽离在 `data/catalog.js` 与 `data/hospital_photos.json` 中，维护与扩展无需改页面骨架。
- **首屏极速加载**：关键首屏头图采用 WebP 压缩与 `fetchpriority="high"` 预加载，配合 `manifest.json` 与矢量图标支持添加到手机桌面。

---

## 目录结构

```text
aura-med/
├── index.html               # 官网主页入口
├── manifest.json            # PWA 配置清单
├── css/apple.css            # 苹果素白风格样式表
├── js/                      # 交互逻辑脚本
├── data/
│   ├── catalog.js           # 项目服务目录数据
│   └── hospital_photos.json # 院内实景图库索引
└── assets/                  # 品牌图标（SVG/PNG）、首屏主图与项目配图
```

---

## 本地运行预览

```bash
git clone https://github.com/jenmenxu-ctrl/aura-med.git
cd aura-med
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080` 即可预览完整官网效果。
