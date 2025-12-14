package com.example.web3;

import java.util.Date;

public class PrivateMessage {
    private String fromUser;
    private String toUser;
    private String content;
    private Date timestamp;
    private boolean read;

    public PrivateMessage() {}

    public PrivateMessage(String fromUser, String toUser, String content) {
        this.fromUser = fromUser;
        this.toUser = toUser;
        this.content = content;
        this.timestamp = new Date();
        this.read = false;
    }

    // Getters and Setters
    public String getFromUser() { return fromUser; }
    public void setFromUser(String fromUser) { this.fromUser = fromUser; }

    public String getToUser() { return toUser; }
    public void setToUser(String toUser) { this.toUser = toUser; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public Date getTimestamp() { return timestamp; }
    public void setTimestamp(Date timestamp) { this.timestamp = timestamp; }

    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }

    @Override
    public String toString() {
        return String.format("[%s] %s -> %s: %s",
                timestamp.toString(), fromUser, toUser, content);
    }
}