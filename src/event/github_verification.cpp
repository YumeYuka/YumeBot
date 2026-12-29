module event.github_verification;

import common.util;
import http;
import http.response;
import log;
import std;
import telegram.json;

namespace {

struct VerificationFiles {
    std::filesystem::path directory;

    ~VerificationFiles() {
        std::error_code ignored;
        for (const auto name : {"signers", "signature", "challenge"}) {
            std::filesystem::remove(directory / name, ignored);
        }
        std::filesystem::remove(directory, ignored);
    }

    auto write(std::string_view name, std::string_view content) const -> void {
        std::ofstream file;
        file.exceptions(std::ios::badbit | std::ios::failbit);
        file.open(directory / name, std::ios::binary);
        file << content;
        file.close();
    }
};

auto verify_with_keys(
    const std::string &signers, const std::string &challenge, const std::string &signature
) -> GitHubVerification {
    if (signers.empty()) {
        return GitHubVerification::invalid;
    }

    std::random_device random;
    const auto directory = std::filesystem::temp_directory_path()
        / std::format("yumebot-{:08x}{:08x}{:08x}{:08x}", random(), random(), random(), random());
    if (!std::filesystem::create_directory(directory)) {
        return GitHubVerification::unavailable;
    }
    const VerificationFiles files{directory};
#ifndef _WIN32
    std::filesystem::permissions(directory, std::filesystem::perms::owner_all);
#endif
    files.write("signers", signers);
    files.write("signature", signature + "\n");
    // Only generated paths enter the shell command. OpenSSH reads the submitted proof from files.
    const auto command = "ssh-keygen -q -Y verify -I github -n file -f "
        + shell_quote((directory / "signers").string()) + " -s "
        + shell_quote((directory / "signature").string()) + " < "
        + shell_quote((directory / "challenge").string())
#ifdef _WIN32
        + " >NUL 2>&1";
#else
        + " >/dev/null 2>&1";
#endif
    for (const auto ending : {"\n", "\r\n", ""}) {
        files.write("challenge", challenge + ending);
        if (std::system(command.c_str()) == 0) {
            return GitHubVerification::verified;
        }
    }
    return GitHubVerification::invalid;
}

}  // namespace

auto verify_github_signature(
    const std::string &username, const std::string &challenge, const std::string &signature
) -> GitHubVerification {
    if (username.empty() || username.size() > 39 || username.front() == '-' || username.back() == '-'
        || username.find_first_not_of("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-")
            != std::string::npos
        || !signature.starts_with("-----BEGIN SSH SIGNATURE-----")
        || !signature.ends_with("-----END SSH SIGNATURE-----")) {
        return GitHubVerification::invalid;
    }

    try {
        std::vector<std::pair<std::string, std::string>> headers{
            {"Accept", "application/vnd.github+json"},
            {"User-Agent", "YumeBot"},
        };
        if (const auto *token = std::getenv("GITHUB_TOKEN"); token && *token) {
            headers.emplace_back("Authorization", "Bearer " + std::string{token});
        }
        const auto response = HttpClient{}.request(HttpRequestOptions{
            .url = "https://api.github.com/users/" + username + "/keys?per_page=100",
            .headers = headers,
            .follow_location = false,
            .timeout_seconds = 8,
        });
        if (response.status_code == 404) {
            return GitHubVerification::invalid;
        }
        if (!response.ok()) {
            Log::Warn("GitHub SSH key lookup failed: status={}", response.status_code);
            return GitHubVerification::unavailable;
        }

        const auto json = JsonValue::parse(response.body);
        const auto *keys = json.as_array();
        if (!keys) {
            return GitHubVerification::unavailable;
        }
        std::string signers;
        for (const auto &entry : *keys) {
            const auto key = json_string(entry, "key");
            if (key && key->find_first_of("\r\n") == std::string::npos
                && (key->starts_with("ssh-") || key->starts_with("ecdsa-") || key->starts_with("sk-"))) {
                signers += "github " + *key + "\n";
            }
        }
        return verify_with_keys(signers, challenge, signature);
    } catch (const std::exception &) {
        Log::Warn("GitHub SSH verification could not be completed");
        return GitHubVerification::unavailable;
    }
}
