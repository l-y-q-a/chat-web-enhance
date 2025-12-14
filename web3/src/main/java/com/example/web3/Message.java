package com.example.web3;

import java.util.Date;

public class Message {
    private String username;
    private String content;
    private Date timestamp;
    private String type; // "user", "system", "join", "leave"
    private String color; // 用户消息颜色

    public Message() {}

    public Message(String username, String content) {
        this.username = username;
        this.content = content;
        this.timestamp = new Date();
        this.type = "user";
        this.color = generateUserColor(username);
    }

    public Message(String username, String content, String type) {
        this.username = username;
        this.content = content;
        this.timestamp = new Date();
        this.type = type;
        this.color = generateUserColor(username);
    }

    // Getters and Setters
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public Date getTimestamp() { return timestamp; }
    public void setTimestamp(Date timestamp) { this.timestamp = timestamp; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }

    // 根据用户名生成颜色
    private String generateUserColor(String username) {
        if (username.equals("系统")) {
            return "#e74c3c";
        }

        int hash = username.hashCode();
        String[] colors = {
                "#3498db", "#2ecc71", "#e67e22", "#9b59b6",
                "#1abc9c", "#34495e", "#d35400", "#c0392b",
                "#16a085", "#27ae60", "#2980b9", "#8e44ad"
        };
        return colors[Math.abs(hash) % colors.length];
    }

    @Override
    public String toString() {
        return String.format("[%s] %s: %s",
                timestamp.toString(), username, content);
    }
}