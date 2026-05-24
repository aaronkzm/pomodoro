# Pomodoro 番茄钟桌面应用

## 技术栈
- **桌面框架**: Tauri v2 (Rust + WebView2)
- **前端**: 原生 HTML + CSS + JavaScript (无框架)
- **构建工具**: Vite 6
- **通知**: `@tauri-apps/plugin-notification`

## 项目结构
```
pomodoro/
├── index.html              # Vite 入口
├── src/
│   ├── styles.css          # 暗色主题样式
│   └── app.js              # 计时器逻辑 + UI 控制
├── src-tauri/              # Tauri Rust 后端
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── src/
│   │   ├── main.rs
│   │   └── lib.rs
│   └── capabilities/
└── package.json
```

## 开发命令
```bash
npm run tauri dev      # 启动开发模式（热重载）
npm run tauri build    # 生产构建 → .msi/.exe
npm run dev            # 仅启动 Vite 前端
```

## 核心逻辑
计时器状态机: IDLE → RUNNING → PAUSED → RUNNING → COMPLETE
- 专注 25min / 短休 5min / 长休 15min
- 每 4 个专注后自动切长休
- 设置存储在 localStorage
- 通知通过 Tauri 原生 notification plugin

## 约定
- UI 纯前端，Rust 只做脚手架
- 设置永不进代码
