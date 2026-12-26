"""Read-only Telegram member snapshots for the C++ moderation command."""

import asyncio
import os
from pathlib import Path

from aiohttp import web
from telethon import TelegramClient, errors, functions, types, utils
from telethon.sessions import MemorySession


async def snapshot(client, chat_id, username):
    # A username may have been reassigned since the command was received.
    peer = await client.get_input_entity('@' + username if username else chat_id)
    if utils.get_peer_id(peer) != chat_id:
        raise ValueError('Group identity changed')
    if isinstance(peer, types.InputPeerChannel):
        full = await client(functions.channels.GetFullChannelRequest(peer))
        total = full.full_chat.participants_count
    elif isinstance(peer, types.InputPeerChat):
        total = None
    else:
        raise ValueError('Not a group')

    candidates = []
    scanned = 0
    async for user in client.iter_participants(peer):
        scanned += 1
        if not isinstance(user, types.User) or user.bot:
            continue
        if isinstance(user.participant, (types.ChannelParticipantAdmin, types.ChannelParticipantCreator,
                                         types.ChatParticipantAdmin, types.ChatParticipantCreator)):
            continue
        if user.deleted or (not user.min and (not user.photo or isinstance(user.photo, types.UserProfilePhotoEmpty))):
            candidates.append({'id': user.id, 'deleted': bool(user.deleted)})
    if not scanned:
        raise ValueError('No accessible participants')
    return {'chat_id': chat_id, 'scanned': scanned, 'total': total, 'candidates': candidates}


async def application(token):
    client = TelegramClient(MemorySession(), int(os.environ['TELEGRAM_API_ID']), os.environ['TELEGRAM_API_HASH'])
    await client.start(bot_token=token)

    async def roster(request):
        body = await request.json()
        try:
            result = await asyncio.wait_for(snapshot(client, body['chat_id'], body.get('username')), 165)
        except (errors.RPCError, OSError, ValueError, TimeoutError) as exc:
            print('Member scan failed:', type(exc).__name__, flush=True)
            raise web.HTTPServiceUnavailable() from None
        return web.json_response(result)

    async def close(app):
        await client.log_out()

    app = web.Application()
    app.router.add_post('/roster', roster)
    app.on_cleanup.append(close)
    return app


if __name__ == '__main__':
    settings = Path('config.conf').read_text(encoding='utf-8-sig').splitlines()
    token = next(value.strip() for line in reversed(settings)
                 for key, _, value in [line.partition('=')] if key.strip() == 'bot_token')
    web.run_app(application(token), path='/run/yumebot/roster.sock', access_log=None)
