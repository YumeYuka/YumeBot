# YumeBot

Telegram Bot 的 C++ 后端在 `src/`，入群验证 Mini App 在 `webapp/`。两者通过 Telegram 的 `sendData` 和 `web_app_data` 传递验证结果，可以独立构建和部署。

## 验证前端

使用 Node.js 24 和 Vite+，在仓库根目录执行以下命令。

```bash
cd webapp
vp install --frozen-lockfile
vp dev
```

在 `webapp/` 下运行 `vp check`、`vp test run` 和 `vp run build`。构建产物在 `webapp/dist/`。工作流会从 GitHub Pages 读取部署路径，兼容 `/YumeBot/` 和自定义域名根目录。浏览器可预览页面，回传结果需从 Telegram 的验证按钮打开。

向 `Moe` 推送前端或部署工作流的改动时，`Deploy webapp` 会发布到 GitHub Pages，也可手动触发。首次部署时，在本仓库的 Settings → Pages 中选择 GitHub Actions，确认原站点已解绑后再绑定 `verify.yumeyuka.moe`。如更换域名，同步更新 `webapp/public/CNAME`、`webapp/index.html` 和 Bot 的 `MINI_APP_URL`（配置文件中为 `mini_app_url`）。

## C++ 后端

在 `.env` 中配置 `BOT_TOKEN` 和 `MINI_APP_URL=https://verify.yumeyuka.moe`。Docker 镜像只运行后端。

```yaml
services:
  yumebot:
    image: ghcr.io/yumeyuka/yumebot:latest
    pull_policy: always
    container_name: yumebot
    restart: unless-stopped
    working_dir: /app
    environment:
      BOT_TOKEN: ${BOT_TOKEN:-}
      MINI_APP_URL: ${MINI_APP_URL:-}
      BILIBILI_ADMIN_ID: ${BILIBILI_ADMIN_ID:-}
      NETEASE_MUSIC_U: ${NETEASE_MUSIC_U:-}
      # 可选：同时设置 ID 和 HASH 即在容器内启动本地 telegram-bot-api（上传上限提升至 2GB）
      TELEGRAM_API_ID: ${TELEGRAM_API_ID:-}
      TELEGRAM_API_HASH: ${TELEGRAM_API_HASH:-}
      TELEGRAM_API_BASE_URL: ${TELEGRAM_API_BASE_URL:-}
    volumes:
      - ./data:/app/data
```
