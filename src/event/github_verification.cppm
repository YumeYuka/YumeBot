export module event.github_verification;

import std;

export auto valid_github_username(std::string_view username) -> bool;
export auto verify_github_signature(
    const std::string &username, const std::string &state, const std::string &signature
) -> bool;
