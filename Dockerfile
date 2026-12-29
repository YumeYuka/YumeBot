# telegram-bot-api 使用官方预编译镜像（Alpine/musl 构建），无需从源码编译 tdlib
FROM aiogram/telegram-bot-api:9.6 AS telegram-bot-api

# Export the Linux Bot API binary and its musl runtime libraries as regular files.
# The upstream image stores zlib under /usr/lib and several entries are symlinks.
RUN mkdir -p /opt/telegram-bot-api \
 && cp -L /usr/local/bin/telegram-bot-api /opt/telegram-bot-api/telegram-bot-api \
 && cp -L /usr/lib/libstdc++.so.6 /opt/telegram-bot-api/libstdc++.so.6 \
 && cp -L /usr/lib/libgcc_s.so.1 /opt/telegram-bot-api/libgcc_s.so.1 \
 && cp -L /usr/lib/libssl.so.3 /opt/telegram-bot-api/libssl.so.3 \
 && cp -L /usr/lib/libcrypto.so.3 /opt/telegram-bot-api/libcrypto.so.3 \
 && cp -L /usr/lib/libz.so.1 /opt/telegram-bot-api/libz.so.1

# Clang 23 / libc++ 需要 glibc 2.38+，与 CI 的 ubuntu-24.04 对齐。
# telegram-bot-api 仍按 ReYumeBot 方式：系统 musl + Alpine 拷出来的运行库。
FROM ubuntu:24.04

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    ffmpeg \
    libcurl4 \
    musl \
    openssh-client \
    python3-venv \
    && rm -rf /var/lib/apt/lists/*

RUN python3 -m venv /opt/roster \
 && /opt/roster/bin/pip install --no-cache-dir telethon==1.46.0 aiohttp==3.13.5

# telegram-bot-api 二进制是 musl 链接的：连同 musl 版运行库一并拷入，
# 用包装脚本把 LD_LIBRARY_PATH 限定在该进程内，避免影响主程序（glibc）。
COPY --from=telegram-bot-api /opt/telegram-bot-api/ /usr/local/lib/telegram-bot-api/
RUN printf '#!/bin/sh\nexport LD_LIBRARY_PATH=/usr/local/lib/telegram-bot-api${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}\nexec /usr/local/lib/telegram-bot-api/telegram-bot-api "$@"\n' > /usr/local/bin/telegram-bot-api \
 && chmod +x /usr/local/bin/telegram-bot-api

WORKDIR /app

COPY yumebot /app/yumebot
COPY lib /app/lib
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
COPY scripts/member_roster.py /app/scripts/member_roster.py

RUN chmod +x /app/yumebot /app/docker-entrypoint.sh

ENTRYPOINT ["/app/docker-entrypoint.sh"]
