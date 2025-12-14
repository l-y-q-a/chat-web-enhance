package com.example.web3;

import java.util.Date;

class UserSession {
    private String username;
    private String sessionId;
    private Date joinTime;

    public UserSession(String username, String sessionId) {
        this.username = username;
        this.sessionId = sessionId;
        this.joinTime = new Date();
    }

    public String getUsername() { return username; }
    public String getSessionId() { return sessionId; }
    public Date getJoinTime() { return joinTime; }
}