export module event.github_verification;

import std;

export enum class GitHubVerification {
    verified,
    invalid,
    unavailable,
};

export auto verify_github_signature(
    const std::string &username, const std::string &challenge, const std::string &signature
) -> GitHubVerification;
