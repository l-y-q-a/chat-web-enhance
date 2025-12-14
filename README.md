## 📋 项目概述
在基础聊天室上新增私聊功能和在线用户列表，支持一对一私密聊天和多窗口管理。

## 🆕 新增核心功能
- **在线用户列表** - 实时显示所有在线用户
- **私聊系统** - 用户间一对一私密聊天
- **私聊窗口管理** - 多窗口、可拖动、可最小化
- **未读消息提醒** - 红点标记未读私聊
- **Web监听器** - 自动管理用户会话状态

## 📁 新增文件结构
```
src/main/java/com/example/web3/
├── PrivateMessage.java        # 私聊消息实体
├── PrivateChatService.java    # 私聊管理服务（单例）
└── UserSessionListener.java   # 会话监听器（@WebListener）

src/main/webapp/
├── js/chat-ui.js              # 新增：UI管理（ChatUI类）
├── css/style.css              # 更新：添加私聊样式
└── index.html                 # 更新：添加私聊HTML结构
```

## 🔄 升级步骤
1. **添加Java文件**：将三个新增Java类放入对应包
2. **更新ChatServlet**：添加私聊相关处理逻辑
3. **创建chat-ui.js**：实现在线用户列表和私聊窗口
4. **更新CSS**：添加 `.online-users-sidebar` 和 `.private-chat-container` 样式
5. **更新HTML**：添加在线用户列表和私聊模板
6. **更新chat.js**：chat.js中初始化ChatUI


## 🎯 使用流程
### 1. 登录系统
- 输入昵称（2-20字符）
- 进入公共聊天室

### 2. 查看在线用户
- 右侧显示在线用户列表
- 自己标记为"自己"，他人显示"私聊"按钮

### 3. 发起私聊
- 点击目标用户的"💬 私聊"按钮
- 弹出私聊窗口（可拖动、最小化、关闭）

### 4. 私聊操作
- **发送消息**：在私聊窗口输入内容，按Enter或点击发送
- **多窗口**：可同时与多个用户私聊
- **未读提醒**：用户列表显示未读消息数

## 🛠️ 主要技术实现
### 后端增强
```java
// ChatServlet新增方法
private void handleSendPrivateMessage(HttpServletRequest request, PrintWriter out) {
    // 发送私聊消息
}

// PrivateChatService - 私聊消息存储
private final Map<String, List<PrivateMessage>> privateMessages = new ConcurrentHashMap<>();
```

### 前端增强
```javascript
// chat-ui.js - 核心类
class ChatUI {
    // 管理在线用户列表和私聊窗口
}

class PrivateChatWindow {
    // 单个私聊窗口管理
}
```

## 📊 数据存储设计
```
私聊消息存储键：user1-user2（按字母排序）
示例：用户A和B的聊天，存储键为 "A-B"

特性：
- 双向存储（A-B和B-A指向同一列表）
- 自动清理（每个会话最多100条）
- 线程安全（ConcurrentHashMap）
```

## 🔐 权限与安全
- **权限验证**：只能获取自己参与的私聊记录
- **在线检查**：发送私聊时验证目标用户在线状态
- **输入过滤**：所有用户输入进行HTML转义
- **会话清理**：用户离开时自动清理相关数据

## 🔧 配置要点
### ChatServlet需新增：
- 初始化PrivateChatService实例
- 添加doGet/doPost的私聊action处理
- 新增JSON转换方法

### 前端需配置：
- 在chat.js中初始化ChatUI
- 确保CSS样式正确加载
- 私聊窗口使用HTML5 Template标签
