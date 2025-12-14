package com.example.web3;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class ChatService {
    private static ChatService instance;
    private List<Message> messages;
    private static final int MAX_MESSAGES = 100;

    private ChatService() {
        messages = Collections.synchronizedList(new ArrayList<>());
    }

    public static synchronized ChatService getInstance() {
        if (instance == null) {
            instance = new ChatService();
        }
        return instance;
    }

    public void addMessage(String username, String content) {
        if (username == null || username.trim().isEmpty() ||
                content == null || content.trim().isEmpty()) {
            return;
        }

        Message message = new Message(username.trim(), content.trim());
        messages.add(message);

        // 限制消息数量，防止内存溢出
        if (messages.size() > MAX_MESSAGES) {
            messages.remove(0);
        }
    }

    public List<Message> getMessages() {
        return new ArrayList<>(messages);
    }

    public void clearMessages() {
        messages.clear();
    }

    public int getMessageCount() {
        return messages.size();
    }

}