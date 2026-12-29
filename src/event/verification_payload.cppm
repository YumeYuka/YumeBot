export module event.verification_payload;

import std;
import telegram.json;

export struct VerificationPayload {
    std::optional<int> schema_version{};
    std::optional<std::string> event{};
    std::optional<std::string> type{};
    std::optional<std::string> github_username{};
    std::optional<std::string> challenge{};
    std::optional<std::string> ssh_signature{};
    std::optional<int> quiz_score{};

    [[nodiscard]] auto is_verified_event() const -> bool;
    [[nodiscard]] auto is_github_event() const -> bool;

    static auto from_json_string(std::string_view data) -> VerificationPayload;
};
