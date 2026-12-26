module event.command;

import http;
import http.response;
import log;
import std;
import telegram;
import telegram.chat;
import telegram.json;
import telegram.member;
import telegram.message;
import telegram.types;
import telegram.user;

namespace {

struct Candidate {
    TelegramId id;
    bool deleted;
};

struct Roster {
    std::int64_t scanned;
    std::optional<std::int64_t> total;
    std::vector<Candidate> candidates;
};

auto fetch_roster(const Chat &chat) -> Roster {
    JsonValue::Object body;
    json_put(body, "chat_id", chat.id);
    json_put(body, "username", chat.username);
    const auto response = HttpClient{}.request(HttpRequestOptions{
        .url = "http://localhost/roster",
        .method = "POST",
        .body = JsonValue::object(std::move(body)).dump(),
        .follow_location = false,
        .unix_socket = "/run/yumebot/roster.sock",
    });
    if (!response.ok()) {
        throw std::runtime_error("Member roster unavailable");
    }
    const auto json = JsonValue::parse(response.body);
    const auto *list = json_array(json, "candidates");
    if (!list || json_i64(json, "chat_id") != chat.id) {
        throw std::runtime_error("Invalid member roster");
    }
    Roster roster{json_i64(json, "scanned").value(), json_i64(json, "total"), {}};
    roster.candidates.reserve(list->size());
    for (const auto &item : *list) {
        roster.candidates.push_back({json_i64(item, "id").value(), json_bool(item, "deleted").value()});
    }
    return roster;
}

auto clean_members(const TelegramBotClient &bot, const Chat &chat, TelegramId operator_id, const Roster &roster)
    -> std::string {
    int deleted = 0, no_photo = 0, failed = 0;
    for (const auto &[id, is_deleted] : roster.candidates) {
        if (id == operator_id) {
            continue;
        }
        if (!is_deleted) {
            const auto photos = bot.get_user_profile_photos({.user_id = id, .limit = 1});
            if (!photos.succeeded()) {
                ++failed;
                continue;
            }
            if (photos.result->total_count != 0) {
                continue;
            }
        }

        // Recheck membership immediately before removal: users can leave or be promoted during a scan.
        const auto current = bot.get_chat_member({.chat_id = chat.id, .user_id = id});
        if (!current.succeeded()) {
            ++failed;
            continue;
        }
        const auto &member = *current.result;
        if (member.user.id != id || member.user.is_bot || (member.status != "member"
            && !(member.status == "restricted" && member.is_member == true))) {
            continue;
        }

        // In supergroups unbanChatMember(false) removes a current member without a permanent ban.
        const auto result = chat.type == "supergroup"
            ? bot.unban_chat_member({.chat_id = chat.id, .user_id = id, .only_if_banned = false})
            : bot.ban_chat_member({.chat_id = chat.id, .user_id = id, .revoke_messages = false});
        if (!result.succeeded() || !*result.result) {
            ++failed;
        } else if (is_deleted) {
            ++deleted;
        } else {
            ++no_photo;
        }
    }
    auto text = "已扫描 " + std::to_string(roster.scanned)
        + " 人，踢出无可见头像成员 " + std::to_string(no_photo)
        + " 人、已注销账号 " + std::to_string(deleted)
        + " 人，查询或操作失败 " + std::to_string(failed) + " 人。";
    if (roster.total && roster.scanned < *roster.total) {
        text += "群成员共 " + std::to_string(*roster.total) + " 人，Telegram 未返回全部名单。";
    }
    return text;
}

}  // namespace

auto CommandHandler::start_cleanup(TelegramBotClient &bot, const Message &message) -> void {
    cleanup_job_ = std::async(std::launch::async, [&bot, chat = message.chat, thread = message.message_thread_id,
                                                  operator_id = message.from->id] {
        (void)bot.send_message(chat.id, "正在扫描群成员，将踢出无可见头像或已注销的普通成员。", {}, thread);
        std::string summary;
        try {
            const auto roster = fetch_roster(chat);
            summary = clean_members(bot, chat, operator_id, roster);
        } catch (const std::exception &ex) {
            Log::Warn("Member cleanup interrupted: chat={}, error={}", chat.id, ex.what());
            summary = "清理中断，请检查成员列表服务、Telegram API 配置和群管理权限。";
        }
        (void)bot.send_message(chat.id, std::move(summary), {}, thread);
    });
}
