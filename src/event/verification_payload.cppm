export module event.verification_payload;

import std;

export struct VerificationPayload {
    std::string state;
    std::string ticket;
    std::string github_username;
    std::string signature;

    static auto parse(std::string_view data) -> std::optional<VerificationPayload>;
    [[nodiscard]] auto verify(std::string_view endpoint) const -> bool;
};
