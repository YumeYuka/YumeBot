module event.github_verification;

import common.util;
import http;
import http.response;
import std;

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

auto verify_with_keys(const std::string &keys, const std::string &state, const std::string &signature) -> bool {
    std::istringstream lines{keys};
    std::string signers;
    for (std::string line; std::getline(lines, line);) {
        if (line.starts_with("ssh-") || line.starts_with("ecdsa-") || line.starts_with("sk-")) {
            signers += "github " + line + "\n";
        }
    }
    if (signers.empty()) {
        return false;
    }

    std::random_device random;
    const auto directory = std::filesystem::temp_directory_path()
        / std::format("yumebot-{:08x}{:08x}", random(), random());
    if (!std::filesystem::create_directory(directory)) {
        return false;
    }
    const VerificationFiles files{directory};
    files.write("signers", signers);
    files.write("signature", signature + "\n");
    // Only generated filenames enter the command. OpenSSH reads all inputs from files.
    const auto command = "ssh-keygen -q -Y verify -I github -n yumebot -f "
        + shell_quote((directory / "signers").string()) + " -s "
        + shell_quote((directory / "signature").string()) + " < "
        + shell_quote((directory / "challenge").string());
    for (const auto ending : {"\n", "\r\n"}) {
        files.write("challenge", "YumeBot:" + state + ending);
        if (std::system(command.c_str()) == 0) {
            return true;
        }
    }
    return false;
}
}

auto valid_github_username(std::string_view username) -> bool {
    return !username.empty() && username.size() <= 39 && username.front() != '-' && username.back() != '-'
        && username.find_first_not_of("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-")
            == std::string_view::npos;
}

auto verify_github_signature(
    const std::string &username, const std::string &state, const std::string &signature
) -> bool {
    try {
        const auto keys = HttpClient{}.request(HttpRequestOptions{
            .url = "https://github.com/" + username + ".keys",
            .follow_location = false,
            .timeout_seconds = 5,
        });
        return keys.ok() && verify_with_keys(keys.body, state, signature);
    } catch (const std::exception &) {
        return false;
    }
}
