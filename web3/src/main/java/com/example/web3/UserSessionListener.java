package com.example.web3;

import jakarta.servlet.annotation.WebListener;
import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpSessionBindingEvent;
import jakarta.servlet.http.HttpSessionBindingListener;
import java.util.concurrent.ConcurrentHashMap;

@WebListener
public class UserSessionListener implements HttpSessionListener, HttpSessionBindingListener {

    private static final ConcurrentHashMap<String, HttpSession> userSessions = new ConcurrentHashMap<>();

    @Override
    public void sessionCreated(HttpSessionEvent se) {
        // 可以在这里执行会话创建时的初始化
        System.out.println("Session created: " + se.getSession().getId());
    }

    @Override
    public void sessionDestroyed(HttpSessionEvent se) {
        HttpSession session = se.getSession();
        String username = (String) session.getAttribute("username");

        if (username != null) {
            // 从在线用户列表中移除
            userSessions.remove(username);

            // 通知其他用户该用户已离线
            System.out.println("User " + username + " logged out due to session timeout");
        }
    }

    public static void addUserSession(String username, HttpSession session) {
        if (username != null && session != null) {
            userSessions.put(username, session);
            session.setAttribute("username", username);
        }
    }

    public static void removeUserSession(String username) {
        userSessions.remove(username);
    }

    public static boolean isUserOnline(String username) {
        return userSessions.containsKey(username);
    }

    public static int getOnlineUserCount() {
        return userSessions.size();
    }

    public static ConcurrentHashMap<String, HttpSession> getUserSessions() {
        return userSessions;
    }

    @Override
    public void valueBound(HttpSessionBindingEvent event) {
        System.out.println("Attribute bound: " + event.getName() + " = " + event.getValue());
    }

    @Override
    public void valueUnbound(HttpSessionBindingEvent event) {
        System.out.println("Attribute unbound: " + event.getName() + " = " + event.getValue());
    }
}