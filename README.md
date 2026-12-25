# YumeBot

入群验证 Mini App 默认显示米哈游登录，也可切换至 GitHub SSH 验签。申请有效期 5 分钟。Bot 为每次申请生成独立的 `state`，只接受申请人私聊回传的本次凭据。审批或解禁成功后删除待验证记录。前端和 Bot 需要同步升级，旧版成功事件不再生效。

## 验证方式

**米哈游登录**需要另行提供获授权的托管登录服务。仓库提供回跳和一次性票据核销模块，不包含生产登录页。未配置时页面仍可切换到 SSH。

1. 在 GitHub Actions 仓库变量中设置 `VITE_LOGIN_URL` 为托管登录页的 HTTPS 地址，本地开发时可写入 `webapp/.env.local`。页面会带上本次申请的 `state`。
2. 在受信任的登录后端单例中调用 `createLoginTickets(MINI_APP_URL)`，实现见 [login-tickets.mjs](verification/login-tickets.mjs)。登录服务应把 state 与本次登录会话关联。在服务器收到本次验证码校验的直接响应后调用 `await tickets.finish(state, checkResponse)`。只有 HTTP 成功且 `retcode === 0` 才返回回跳 URL。失败返回 `null`，留在登录页重试。禁止用浏览器提交的校验结果签发票据。
3. 成功后在同一 WebView 内跳回返回的 URL。票据位于 URL 片段中，60 秒有效。Mini App 只通过 Telegram 回传事件名、state 和票据。无需查角色、提取 Cookie 或保存登录响应。
4. 将同一个实例的 `tickets.redeem` 挂载为 Bot 可访问的私有 POST 接口，地址填入 `LOGIN_REDEEM_URL` 或 `login_redeem_url`。使用 HTTPS 或本机 `http://127.0.0.1:端口/路径`。请求体为 JSON，包含 state 和 ticket。仅首次匹配返回 204，禁止重定向和缓存。票据保存在单进程内存中，服务重启后需要重新登录。

**GitHub SSH** 无需配置米哈游服务。按页面命令在本机签名，提交 GitHub 用户名和完整 SSH 签名。浏览器先验签，Bot 再读取 GitHub 公开密钥并调用 `ssh-keygen -Y verify`，命名空间为 `yumebot`。私钥保留在本机。Docker 镜像已包含 OpenSSH 客户端，其他环境需确保 `ssh-keygen` 在 PATH 中。

运行 `node --test verification/login-tickets.test.mjs` 可离线测试票据签发、过期和防重放。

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
      LOGIN_REDEEM_URL: ${LOGIN_REDEEM_URL:-}
      BILIBILI_ADMIN_ID: ${BILIBILI_ADMIN_ID:-}
      NETEASE_MUSIC_U: ${NETEASE_MUSIC_U:-}
      # 可选：同时设置 ID 和 HASH 即在容器内启动本地 telegram-bot-api（上传上限提升至 2GB）
      TELEGRAM_API_ID: ${TELEGRAM_API_ID:-}
      TELEGRAM_API_HASH: ${TELEGRAM_API_HASH:-}
      TELEGRAM_API_BASE_URL: ${TELEGRAM_API_BASE_URL:-}
    volumes:
      - ./data:/app/data
```
