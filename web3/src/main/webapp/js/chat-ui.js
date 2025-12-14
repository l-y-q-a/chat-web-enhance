/**
 * 在线用户列表和私聊功能管理
 */
class ChatUI {
    constructor(chatRoom) {
        console.log('ChatUI constructor called for user:', chatRoom.currentUser);
        this.chatRoom = chatRoom;
        this.currentUser = chatRoom.currentUser;
        this.privateChats = new Map();
        this.unreadCounts = {};
        this.onlineUsers = [];

        this.onlineUsersSidebar = document.getElementById('onlineUsersSidebar');
        this.onlineUsersList = document.getElementById('onlineUsersList');
        this.onlineUsersCount = document.getElementById('onlineUsersCount');
        this.privateChatTemplate = document.getElementById('privateChatTemplate');

        this.init();
    }

    init() {
        console.log('Initializing ChatUI...');

        if (this.onlineUsersSidebar) {
            this.onlineUsersSidebar.style.display = 'block';
        }

        this.loadOnlineUsers();
        this.startPolling();
        this.loadUnreadCounts();

        console.log('ChatUI initialized successfully');
    }

    async loadOnlineUsers() {
        if (!this.currentUser) return;

        try {
            const response = await fetch(
                `chat?action=getOnlineUsersWithStatus&currentUser=${encodeURIComponent(this.currentUser)}`
            );
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            const users = await response.json();
            this.onlineUsers = users;
            this.displayOnlineUsers(users);

            if (this.onlineUsersCount) {
                this.onlineUsersCount.textContent = users.length;
            }
        } catch (error) {
            console.error('加载在线用户失败:', error);
        }
    }

    displayOnlineUsers(users) {
        if (!this.onlineUsersList) return;

        if (!users || users.length === 0) {
            this.onlineUsersList.innerHTML = '<div style="text-align: center; color: #7f8c8d; padding: 20px;">暂无在线用户</div>';
            return;
        }

        let html = '';
        users.forEach(user => {
            const isCurrent = user.username === this.currentUser;
            const unreadCount = this.unreadCounts[user.username] || 0;

            html += `
                <div class="user-item ${isCurrent ? 'current-user' : ''}" data-username="${this.escapeHtml(user.username)}">
                    <div class="user-info">
                        <div class="user-status"></div>
                        <span class="user-name">${this.escapeHtml(user.username)}</span>
                        ${unreadCount > 0 ? `<span class="unread-badge">${unreadCount}</span>` : ''}
                    </div>
                    <div class="user-actions">
                        ${!isCurrent ?
                `<button class="btn-private" data-target="${this.escapeHtml(user.username)}">💬 私聊</button>` :
                '<span style="font-size: 0.8em; color: #7f8c8d;">自己</span>'
            }
                    </div>
                </div>
            `;
        });

        this.onlineUsersList.innerHTML = html;
        this.attachPrivateButtonListeners();
    }

    attachPrivateButtonListeners() {
        const privateButtons = this.onlineUsersList.querySelectorAll('.btn-private');
        privateButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                const targetUser = button.getAttribute('data-target');
                if (targetUser) {
                    this.startPrivateChat(targetUser);
                }
            });
        });
    }

    startPrivateChat(targetUser) {
        console.log('Starting private chat with:', targetUser);

        if (this.privateChats.has(targetUser)) {
            const chatWindow = this.privateChats.get(targetUser);
            chatWindow.bringToFront();
            return;
        }

        const privateChat = new PrivateChatWindow(this.currentUser, targetUser, this);
        this.privateChats.set(targetUser, privateChat);

        delete this.unreadCounts[targetUser];
        this.updateOnlineUsersDisplay();
    }

    async loadUnreadCounts() {
        if (!this.currentUser) return;

        try {
            const response = await fetch(
                `chat?action=getUnreadCounts&currentUser=${encodeURIComponent(this.currentUser)}`
            );
            if (!response.ok) throw new Error('Network response was not ok');

            const counts = await response.json();
            this.unreadCounts = counts;
            this.updateOnlineUsersDisplay();
        } catch (error) {
            console.error('加载未读消息计数失败:', error);
        }
    }

    updateOnlineUsersDisplay() {
        if (!this.onlineUsersList) return;

        const userItems = this.onlineUsersList.querySelectorAll('.user-item');
        userItems.forEach(item => {
            const usernameElement = item.querySelector('.user-name');
            if (usernameElement) {
                const username = usernameElement.textContent;
                const unreadCount = this.unreadCounts[username] || 0;

                let badge = item.querySelector('.unread-badge');
                if (unreadCount > 0) {
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'unread-badge';
                        const userInfo = item.querySelector('.user-info');
                        userInfo.appendChild(badge);
                    }
                    badge.textContent = unreadCount;
                } else if (badge) {
                    badge.remove();
                }
            }
        });
    }

    startPolling() {
        this.loadOnlineUsers();
        this.onlineUsersPolling = setInterval(() => {
            if (this.currentUser) {
                this.loadOnlineUsers();
            }
        }, 3000);

        this.unreadPolling = setInterval(() => {
            if (this.currentUser) {
                this.loadUnreadCounts();
            }
        }, 5000);
    }

    closePrivateChat(targetUser) {
        if (this.privateChats.has(targetUser)) {
            const chatWindow = this.privateChats.get(targetUser);
            chatWindow.close();
            this.privateChats.delete(targetUser);
        }
    }

    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') return '';
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    destroy() {
        if (this.onlineUsersPolling) clearInterval(this.onlineUsersPolling);
        if (this.unreadPolling) clearInterval(this.unreadPolling);

        this.privateChats.forEach(chat => chat.close());
        this.privateChats.clear();

        if (this.onlineUsersSidebar) {
            this.onlineUsersSidebar.style.display = 'none';
        }
    }
}

/**
 * 私聊窗口类 - 简化版本
 */
class PrivateChatWindow {
    constructor(currentUser, targetUser, chatUI) {
        this.currentUser = currentUser;
        this.targetUser = targetUser;
        this.chatUI = chatUI;
        this.isMinimized = false;
        this.isDragging = false;
        this.dragOffset = { x: 0, y: 0 };

        // 添加防重复状态
        this.isLoading = false;
        this.isSending = false;
        this.lastLoadTime = 0;
        this.pendingMessages = []; // 待确认的消息

        this.createWindow();
        this.initEventListeners();
        this.loadMessages();
        this.startPolling();
    }

    createWindow() {
        if (!this.chatUI.privateChatTemplate) return;

        const template = this.chatUI.privateChatTemplate.content.cloneNode(true);
        this.container = template.querySelector('.private-chat-container');

        const targetUserName = this.container.querySelector('.target-user-name');
        if (targetUserName) {
            targetUserName.textContent = this.escapeHtml(this.targetUser);
        }

        const messageInput = this.container.querySelector('.private-message-input');
        if (messageInput) {
            messageInput.placeholder = `发送私信给 ${this.escapeHtml(this.targetUser)}...`;
        }

        // 设置窗口位置
        const existingChats = document.querySelectorAll('.private-chat-container').length;
        const rightOffset = 280 + existingChats * 360;
        this.container.style.right = `${rightOffset}px`;
        this.container.style.bottom = '20px';
        this.container.style.zIndex = 1000 + existingChats;

        document.body.appendChild(this.container);

        // 获取DOM元素引用
        this.messagesContainer = this.container.querySelector('.private-chat-messages');
        this.messageInput = this.container.querySelector('.private-message-input');
        this.sendBtn = this.container.querySelector('.private-send-btn');
        this.header = this.container.querySelector('.private-chat-header');
        this.closeBtn = this.container.querySelector('.btn-close-private');
    }

    initEventListeners() {
        if (!this.messageInput || !this.sendBtn || !this.closeBtn) return;

        this.messageInput.addEventListener('input', () => this.validateMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        this.sendBtn.addEventListener('click', () => this.sendMessage());
        this.closeBtn.addEventListener('click', () => {
            this.chatUI.closePrivateChat(this.targetUser);
        });

        this.header.addEventListener('mousedown', (e) => this.startDrag(e));
        document.addEventListener('mousemove', (e) => this.handleDrag(e));
        document.addEventListener('mouseup', () => this.stopDrag());

        this.header.addEventListener('click', (e) => {
            if (e.target === this.header || e.target.classList.contains('private-chat-title')) {
                if (this.messageInput) {
                    this.messageInput.focus();
                }
                this.bringToFront();
            }
        });
    }

    // 加载方法，防止重复
    async loadMessages() {
        // 防止重复加载
        const now = Date.now();
        if (this.isLoading || (now - this.lastLoadTime < 500)) {
            return;
        }

        this.isLoading = true;
        this.lastLoadTime = now;

        try {
            const response = await fetch(
                `chat?action=getPrivateMessages&user1=${encodeURIComponent(this.currentUser)}&user2=${encodeURIComponent(this.targetUser)}&currentUser=${encodeURIComponent(this.currentUser)}`
            );

            if (!response.ok) throw new Error('Network response was not ok');

            const messages = await response.json();
            this.displaySimpleMessages(messages);

        } catch (error) {
            console.error('加载私聊消息失败:', error);
        } finally {
            this.isLoading = false;
        }
    }

    // 消息显示，去重逻辑
    displaySimpleMessages(messages) {
        if (!this.messagesContainer) return;

        if (!messages || messages.length === 0) {
            this.messagesContainer.innerHTML = `
                <div style="text-align: center; color: #7f8c8d; padding: 40px 20px;">
                    开始与 ${this.escapeHtml(this.targetUser)} 的私聊
                </div>
            `;
            return;
        }

        // 去重：基于内容和时间
        const seenMessages = new Set();
        let html = '';

        messages.forEach(message => {
            const key = `${message.fromUser}:${message.content}:${new Date(message.timestamp).getTime()}`;
            if (!seenMessages.has(key)) {
                seenMessages.add(key);

                const isOwn = message.fromUser === this.currentUser;
                let displayTime;

                try {
                    const date = new Date(message.timestamp);
                    displayTime = date.toLocaleString('zh-CN', {
                        month: '2-digit',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                    });
                } catch (error) {
                    displayTime = '刚刚';
                }

                html += `
                    <div class="private-message ${isOwn ? 'own' : 'other'}">
                        <div class="private-message-header">
                            <span class="private-message-sender">${this.escapeHtml(message.fromUser)}</span>
                            <span class="private-message-time">${displayTime}</span>
                        </div>
                        <div class="private-message-content">${this.formatMessageContent(message.content)}</div>
                    </div>
                `;
            }
        });

        this.messagesContainer.innerHTML = html;
        this.scrollToBottom();
    }

    // 发送方法，避免重复触发
    async sendMessage() {
        const content = this.messageInput.value.trim();

        if (!content || this.isSending) {
            return;
        }

        this.isSending = true;
        this.sendBtn.disabled = true;
        const originalText = this.sendBtn.textContent;
        this.sendBtn.textContent = '发送中...';

        try {
            // 1. 立即显示到界面（乐观更新）
            this.addImmediateMessage(content);

            // 2. 发送到服务器
            const formData = new URLSearchParams();
            formData.append('action', 'sendPrivateMessage');
            formData.append('fromUser', this.currentUser);
            formData.append('toUser', this.targetUser);
            formData.append('content', content);

            const response = await fetch('chat', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.messageInput.value = '';
                this.validateMessage();

                // 延迟刷新一次，确保消息同步
                setTimeout(() => {
                    this.isSending = false;
                    this.loadMessages();
                }, 500);

            } else {
                this.showAlert(result.message || '发送失败');
                this.isSending = false;
                this.loadMessages(); // 失败后刷新
            }
        } catch (error) {
            console.error('发送私聊消息失败:', error);
            this.showAlert('网络错误，发送失败');
            this.isSending = false;
        } finally {
            // 确保按钮状态恢复
            setTimeout(() => {
                this.sendBtn.disabled = false;
                this.sendBtn.textContent = originalText;
            }, 300);
        }
    }

    //立即添加消息（乐观更新）
    addImmediateMessage(content) {
        if (!this.messagesContainer) return;

        const messageDiv = document.createElement('div');
        messageDiv.className = 'private-message own immediate';
        messageDiv.innerHTML = `
            <div class="private-message-header">
                <span class="private-message-sender">${this.escapeHtml(this.currentUser)}</span>
                <span class="private-message-time">刚刚</span>
            </div>
            <div class="private-message-content">${this.formatMessageContent(content)}</div>
        `;

        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();
    }

    validateMessage() {
        if (!this.messageInput || !this.sendBtn) return;
        const message = this.messageInput.value.trim();
        this.sendBtn.disabled = !message;
    }

    formatMessageContent(content) {
        return this.escapeHtml(content)
            .replace(/\n/g, '<br>')
            .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" style="color: #3498db;">$1</a>');
    }

    scrollToBottom() {
        if (this.messagesContainer) {
            this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
        }
    }

    // 减少轮询频率，避免冲突
    startPolling() {
        this.pollingInterval = setInterval(() => {
            if (!this.isMinimized && !this.isLoading && !this.isSending) {
                this.loadMessages();
            }
        }, 4000); // 增加到4秒
    }

    showAlert(message) {
        alert(message);
    }

    bringToFront() {
        const maxZIndex = Array.from(document.querySelectorAll('.private-chat-container'))
            .reduce((max, chat) => {
                const zIndex = parseInt(window.getComputedStyle(chat).zIndex);
                return isNaN(zIndex) ? max : Math.max(max, zIndex);
            }, 1000);

        this.container.style.zIndex = maxZIndex + 1;

        if (this.isMinimized) {
            this.toggleMinimize();
        }

        if (this.messageInput) {
            this.messageInput.focus();
        }
    }

    toggleMinimize() {
        this.isMinimized = !this.isMinimized;
        if (this.isMinimized) {
            this.container.classList.add('private-chat-minimized');
        } else {
            this.container.classList.remove('private-chat-minimized');
            this.loadMessages();
        }
    }

    startDrag(e) {
        if (e.target.classList.contains('btn-close-private')) return;

        this.isDragging = true;
        const rect = this.container.getBoundingClientRect();
        this.dragOffset.x = e.clientX - rect.left;
        this.dragOffset.y = e.clientY - rect.top;

        this.container.style.cursor = 'grabbing';
        this.bringToFront();
    }

    handleDrag(e) {
        if (!this.isDragging) return;

        e.preventDefault();

        const x = e.clientX - this.dragOffset.x;
        const y = e.clientY - this.dragOffset.y;

        this.container.style.left = x + 'px';
        this.container.style.top = y + 'px';
        this.container.style.right = 'auto';
        this.container.style.bottom = 'auto';
    }

    stopDrag() {
        if (this.isDragging) {
            this.isDragging = false;
            this.container.style.cursor = '';
        }
    }

    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') return '';
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    close() {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
        }
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
    }
}

// 导出到全局
window.ChatUI = ChatUI;
window.PrivateChatWindow = PrivateChatWindow;

console.log('chat-ui.js loaded successfully');