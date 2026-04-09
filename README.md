# OldBan（老人居家康养护理助手）

面向高龄长辈的居家护理监测 PWA（微信内置浏览器兼容），支持：
- 本地账号 + PIN 登录
- 血压/心率、血糖等指标录入（含语音降级）
- 历史趋势与图表
- 一键生成 PDF 报告
- 管理员创建患者/账号/绑定关系
- 加密导入/导出数据包（家庭设备间共享）

本项目当前采用“轻量本地模式”：数据默认存储在浏览器 `IndexedDB`，不依赖后端服务。

## 本地开发

```bash
pnpm i
pnpm run dev
```

打开 `http://localhost:5173/`。

## 生产构建

```bash
pnpm run build
pnpm run preview
```

## Vercel 部署

- Framework: Vite
- Build Command: `pnpm run build`
- Output Directory: `dist`

## 压力测试（10 组历史数据）

```bash
pnpm run stress:10
```

生成数据包文件后，可在管理页导入以验证导入链路与渲染性能。

## Excel 模板（护理记录）

仓库内提供基于 `监控表.csv` 生成的适老护理记录模板：
- 文件：`templates/护理监测模板.xlsx`
- 重新生成：

```bash
pnpm i
pnpm run gen:xlsx
```

## 文档

- `docs/PRD_高龄糖尿病居家监测系统.md`
- `docs/TECH_高龄糖尿病居家监测系统_技术架构.md`
- `docs/DESIGN_高龄糖尿病居家监测系统_页面设计.md`
