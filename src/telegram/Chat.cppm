export module telegram.chat;

import std;
import telegram.json;
import telegram.types;

export struct ChatPermissions {
    std::optional<bool> can_send_messages{};
    std::optional<bool> can_send_audios{};
    std::optional<bool> can_send_documents{};
    std::optional<bool> can_send_photos{};
    std::optional<bool> can_send_videos{};
    std::optional<bool> can_send_video_notes{};
    std::optional<bool> can_send_voice_notes{};
    std::optional<bool> can_send_polls{};
    std::optional<bool> can_send_other_messages{};
    std::optional<bool> can_add_web_page_previews{};
    std::optional<bool> can_react_to_messages{};
    std::optional<bool> can_edit_tag{};
    std::optional<bool> can_change_info{};
    std::optional<bool> can_invite_users{};
    std::optional<bool> can_pin_messages{};
    std::optional<bool> can_manage_topics{};

    static auto from_json(const JsonValue &json) -> ChatPermissions {
        return ChatPermissions{
            .can_send_messages = json_bool(json, "can_send_messages"),
            .can_send_audios = json_bool(json, "can_send_audios"),
            .can_send_documents = json_bool(json, "can_send_documents"),
            .can_send_photos = json_bool(json, "can_send_photos"),
            .can_send_videos = json_bool(json, "can_send_videos"),
            .can_send_video_notes = json_bool(json, "can_send_video_notes"),
            .can_send_voice_notes = json_bool(json, "can_send_voice_notes"),
            .can_send_polls = json_bool(json, "can_send_polls"),
            .can_send_other_messages = json_bool(json, "can_send_other_messages"),
            .can_add_web_page_previews = json_bool(json, "can_add_web_page_previews"),
            .can_react_to_messages = json_bool(json, "can_react_to_messages"),
            .can_edit_tag = json_bool(json, "can_edit_tag"),
            .can_change_info = json_bool(json, "can_change_info"),
            .can_invite_users = json_bool(json, "can_invite_users"),
            .can_pin_messages = json_bool(json, "can_pin_messages"),
            .can_manage_topics = json_bool(json, "can_manage_topics"),
        };
    }

    [[nodiscard]] auto to_json() const -> JsonValue {
        JsonValue::Object object;
        json_put(object, "can_send_messages", can_send_messages);
        json_put(object, "can_send_audios", can_send_audios);
        json_put(object, "can_send_documents", can_send_documents);
        json_put(object, "can_send_photos", can_send_photos);
        json_put(object, "can_send_videos", can_send_videos);
        json_put(object, "can_send_video_notes", can_send_video_notes);
        json_put(object, "can_send_voice_notes", can_send_voice_notes);
        json_put(object, "can_send_polls", can_send_polls);
        json_put(object, "can_send_other_messages", can_send_other_messages);
        json_put(object, "can_add_web_page_previews", can_add_web_page_previews);
        json_put(object, "can_react_to_messages", can_react_to_messages);
        json_put(object, "can_edit_tag", can_edit_tag);
        json_put(object, "can_change_info", can_change_info);
        json_put(object, "can_invite_users", can_invite_users);
        json_put(object, "can_pin_messages", can_pin_messages);
        json_put(object, "can_manage_topics", can_manage_topics);
        return JsonValue::object(std::move(object));
    }
};

export struct Chat {
    TelegramId id{};
    std::string type{};
    std::optional<std::string> title{};
    std::optional<std::string> username{};
    std::optional<std::string> first_name{};
    std::optional<std::string> last_name{};
    std::optional<std::string> bio{};
    std::optional<ChatPermissions> permissions{};

    static auto from_json(const JsonValue &json) -> Chat {
        Chat chat;
        chat.id = json_i64(json, "id").value_or(0);
        chat.type = json_string(json, "type").value_or("");
        chat.title = json_string(json, "title");
        chat.username = json_string(json, "username");
        chat.first_name = json_string(json, "first_name");
        chat.last_name = json_string(json, "last_name");
        chat.bio = json_string(json, "bio");
        if (const auto *permissions = json_object(json, "permissions")) {
            chat.permissions = ChatPermissions::from_json(*permissions);
        }
        return chat;
    }
};
