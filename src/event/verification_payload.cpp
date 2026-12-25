module event.verification_payload;

import http;
import http.response;
import event.github_verification;
import std;
import telegram.json;

namespace {
auto valid_token(std::string_view value) -> bool {
    return value.size() == 32 && value.find_first_not_of("0123456789abcdef") == std::string_view::npos;
}
}

auto VerificationPayload::parse(std::string_view data) -> std::optional<VerificationPayload> {
    if (data.size() > 4096) {
        return std::nullopt;
    }
    try {
        const auto json = JsonValue::parse(data);
        const auto state = json_string(json, "state");
        if (!state || !valid_token(*state)) {
            return std::nullopt;
        }
        const auto event = json_string(json, "event");
        if (event == "uid_login_ticket" && json.as_object()->size() == 3) {
            const auto ticket = json_string(json, "ticket");
            if (ticket && valid_token(*ticket)) {
                return VerificationPayload{.state = *state, .ticket = *ticket};
            }
        } else if (event == "github_ssh_signature" && json.as_object()->size() == 4) {
            const auto username = json_string(json, "githubUsername");
            const auto signature = json_string(json, "signature");
            if (username && signature && valid_github_username(*username)
                && signature->starts_with("-----BEGIN SSH SIGNATURE-----")
                && signature->ends_with("-----END SSH SIGNATURE-----")) {
                return VerificationPayload{.state = *state, .github_username = *username, .signature = *signature};
            }
        }
    } catch (const std::exception &) {
        // Never include the submitted data in diagnostics.
    }
    return std::nullopt;
}

auto VerificationPayload::verify(std::string_view endpoint) const -> bool {
    if (!github_username.empty()) {
        return verify_github_signature(github_username, state, signature);
    }
    if (!endpoint.starts_with("https://") && !endpoint.starts_with("http://127.0.0.1:")) {
        return false;
    }
    const std::array headers = {std::pair{std::string{"Content-Type"}, std::string{"application/json"}}};
    const auto result = HttpClient{}.request(HttpRequestOptions{
        .url = std::string{endpoint},
        .method = "POST",
        .body = JsonValue::object({
            {"state", JsonValue::string(state)},
            {"ticket", JsonValue::string(ticket)},
        }).dump(),
        .headers = headers,
        .follow_location = false,
        .timeout_seconds = 5,
    });
    return result.error.empty() && result.status_code == 204;
}
