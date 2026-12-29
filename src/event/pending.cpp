module event.pending;

import std;
import telegram.user;

auto PendingRepository::save(PendingJoinRequest request) -> void {
    std::random_device random;
    std::uniform_int_distribution<unsigned> digit{0, 15};
    request.ssh_challenge = "YumeBot:";
    for (int i = 0; i < 32; ++i) {
        request.ssh_challenge += "0123456789abcdef"[digit(random)];
    }
    by_user_id_[request.user_id] = std::move(request);
}

auto PendingRepository::find_by_user_id(TelegramId user_id) const -> std::optional<PendingJoinRequest> {
    if (const auto it = by_user_id_.find(user_id); it != by_user_id_.end()) {
        return it->second;
    }
    return std::nullopt;
}

auto PendingRepository::find_user_id_by_username(std::string_view username) const -> std::optional<TelegramId> {
    if (const auto it = username_to_user_id_.find(std::string{username}); it != username_to_user_id_.end()) {
        return it->second;
    }
    return std::nullopt;
}

auto PendingRepository::remove_by_user_id(TelegramId user_id) -> void {
    by_user_id_.erase(user_id);
}

auto PendingRepository::confirm_ssh_proof(TelegramId user_id, const std::string &github_username) -> void {
    auto &request = by_user_id_.at(user_id);
    request.verified_github_username = github_username;
    request.expires_at_millis.reset();
}

auto PendingRepository::mark_approved(TelegramId chat_id, TelegramId user_id) -> void {
    approved_members_.emplace(chat_id, user_id);
}

auto PendingRepository::consume_approved(TelegramId chat_id, TelegramId user_id) -> bool {
    return approved_members_.erase({chat_id, user_id}) != 0;
}

auto PendingRepository::record_user(const User &user) -> void {
    if (user.username.has_value() && !user.username->empty()) {
        username_to_user_id_[*user.username] = user.id;
    }
}

auto PendingRepository::remove_expired(std::int64_t now_millis) -> std::vector<PendingJoinRequest> {
    std::vector<PendingJoinRequest> expired;
    for (auto it = by_user_id_.begin(); it != by_user_id_.end();) {
        const auto &pending = it->second;
        if (pending.expires_at_millis.has_value()
            && *pending.expires_at_millis <= now_millis
            && !pending.test_only) {
            expired.push_back(pending);
            it = by_user_id_.erase(it);
        } else {
            ++it;
        }
    }
    return expired;
}
