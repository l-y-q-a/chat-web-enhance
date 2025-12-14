package com.example.web3;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class PrivateChatService {
    private static PrivateChatService instance;
    // 存储私聊消息，键为 "user1-user2"，双向存储
    private final Map<String, List<PrivateMessage>> privateMessages;
    private static final int MAX_PRIVATE_MESSAGES = 100;

    private PrivateChatService() {
        privateMessages = new ConcurrentHashMap<>();
    }

    public static synchronized PrivateChatService getInstance() {
        if (instance == null) {
            instance = new PrivateChatService();
        }
        return instance;
    }

    public void addPrivateMessage(String fromUser, String toUser, String content) {
        if (fromUser == null || toUser == null || content == null ||
                fromUser.trim().isEmpty() || toUser.trim().isEmpty() || content.trim().isEmpty()) {
            return;
        }

        PrivateMessage message = new PrivateMessage(fromUser.trim(), toUser.trim(), content.trim());
        String key1 = getConversationKey(fromUser, toUser);
        String key2 = getConversationKey(toUser, fromUser);

        // 双向存储消息
        addMessageToConversation(key1, message);
        addMessageToConversation(key2, message);

        // 限制每个会话的消息数量
        limitMessages(key1);
        limitMessages(key2);
    }

    private void addMessageToConversation(String key, PrivateMessage message) {
        privateMessages.computeIfAbsent(key, k -> Collections.synchronizedList(new ArrayList<>()))
                .add(message);
    }

    private void limitMessages(String key) {
        List<PrivateMessage> messages = privateMessages.get(key);
        if (messages != null && messages.size() > MAX_PRIVATE_MESSAGES) {
            messages.remove(0);
        }
    }

    public List<PrivateMessage> getPrivateMessages(String user1, String user2) {
        String key = getConversationKey(user1, user2);
        List<PrivateMessage> messages = privateMessages.get(key);
        if (messages == null) {
            return new ArrayList<>();
        }
        return new ArrayList<>(messages);
    }

    public void markMessagesAsRead(String user1, String user2) {
        String key = getConversationKey(user1, user2);
        List<PrivateMessage> messages = privateMessages.get(key);
        if (messages != null) {
            for (PrivateMessage message : messages) {
                if (message.getToUser().equals(user1)) {
                    message.setRead(true);
                }
            }
        }
    }

    public int getUnreadCount(String user, String fromUser) {
        String key = getConversationKey(user, fromUser);
        List<PrivateMessage> messages = privateMessages.get(key);
        if (messages == null) {
            return 0;
        }
        return (int) messages.stream()
                .filter(msg -> msg.getToUser().equals(user) && !msg.isRead())
                .count();
    }

    public Map<String, Integer> getAllUnreadCounts(String user) {
        Map<String, Integer> unreadCounts = new HashMap<>();
        for (String key : privateMessages.keySet()) {
            if (key.startsWith(user + "-") || key.endsWith("-" + user)) {
                String otherUser = getOtherUserFromKey(key, user);
                int count = getUnreadCount(user, otherUser);
                if (count > 0) {
                    unreadCounts.put(otherUser, count);
                }
            }
        }
        return unreadCounts;
    }

    private String getConversationKey(String user1, String user2) {
        // 确保key的一致性：按字母顺序排序用户名
        if (user1.compareTo(user2) < 0) {
            return user1 + "-" + user2;
        } else {
            return user2 + "-" + user1;
        }
    }

    private String getOtherUserFromKey(String key, String currentUser) {
        String[] users = key.split("-");
        if (users[0].equals(currentUser)) {
            return users[1];
        } else {
            return users[0];
        }
    }

    public void clearConversation(String user1, String user2) {
        String key1 = getConversationKey(user1, user2);
        String key2 = getConversationKey(user2, user1);
        privateMessages.remove(key1);
        privateMessages.remove(key2);
    }
}