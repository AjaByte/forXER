const conversationRequestVersions = new Map();

function getSupportiveReply(input, history) {
  const text = input.toLowerCase().replace(/[’']/g, '').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  const previousReply = [...(history || MindCareState.chatHistory)]
    .reverse()
    .find(message => message.sender === 'ai');
  const affirmative = /^(yes|yeah|yep|sure|okay|ok|please|yes please|lets do that|sounds good)$/.test(text);
  const negative = /^(no|no thanks|not now|maybe later|no thank you)$/.test(text);

  if (/\b(suicid\w*|self harm|self-harm|selfharm|kill myself|want to die|dont want to live|not want to live|end my life|hurt myself|cant go on|life isnt worth living)\b/.test(text)) {
    return 'I am really sorry you are going through this. If you might hurt yourself or are in immediate danger, call your local emergency number or go to the nearest emergency department now. Please contact someone you trust and ask them to stay with you. In the US or Canada, call or text 988. In the Philippines, call 1553 or 896-9191. I am an automated support tool, not emergency care.';
  }
  if (affirmative && previousReply && /grounding exercise|would you like to try|would you like to explore/.test(previousReply.text.toLowerCase())) {
    return 'Okay, let us try a quick grounding exercise. Slowly name 5 things you can see, 4 things you can feel, 3 things you can hear, 2 things you can smell, and 1 thing you can taste. Skip anything uncomfortable. What do you notice first?';
  }
  if (negative && previousReply && /would you like|try a quick|talk more/.test(previousReply.text.toLowerCase())) {
    return 'That is completely okay; there is no pressure. We can take this at your pace. What would feel most helpful right now, even if it is just being heard?';
  }
  if (/\b(headache|head hurts|head pain|migraine|feel sick|nauseous|dizzy|dizziness|fainting)\b/.test(text)) {
    return 'I am sorry you are feeling unwell. I cannot tell what is causing these symptoms. If they are sudden or severe, follow an injury, or come with fainting, confusion, weakness, vision changes, fever, or trouble speaking, seek urgent medical care. Otherwise, rest somewhere safe and contact a healthcare professional if symptoms persist or worry you. What symptoms are you noticing, and when did they start?';
  }
  if (/\b(anxious|anxiety|panic|stressed|stress|overwhelmed|worried|nervous)\b/.test(text)) {
    return 'That sounds difficult. If you would like, try breathing in gently for 4 counts and out for 6, a few times—skip it if it feels uncomfortable. What feels like the main source of the stress right now?';
  }
  if (/\b(sad|down|lonely|depressed|depression|crying|hopeless)\b/.test(text)) {
    return 'I am sorry things feel heavy. You do not have to solve everything at once. Would you rather tell me what has been going on, or try one small grounding step?';
  }
  if (/\b(angry|frustrated|frustrating|annoyed|mad)\b/.test(text)) {
    return 'It sounds like something has really frustrated you. If it helps, pause for a slow breath before deciding what to do next. What happened?';
  }
  if (/\b(sleep|insomnia|cannot sleep|cant sleep|trouble sleeping)\b/.test(text)) {
    return 'Trouble sleeping can make the day harder. A quiet, dim space and a break from screens may help some people settle. Is it hard to fall asleep, stay asleep, or both?';
  }
  if (/\b(happy|good|great|better|excited|proud)\b/.test(text)) {
    return 'I am glad there is a good moment today. What has been helping you feel this way?';
  }
  if (/^(hi|hello|hey|good morning|good evening)$/.test(text)) {
    return 'Hi 🌿 You can tell me what is on your mind, ask for a grounding exercise, or use one of the prompts above.';
  }
  if (/\b(grounding|breathe|breathing|calm down)\b/.test(text)) {
    return 'Let us try a gentle grounding exercise. Slowly name 5 things you see, 4 things you feel, 3 things you hear, 2 things you smell, and 1 thing you taste. Skip anything uncomfortable.';
  }
  if (/\b(thank you|thanks)\b/.test(text)) {
    return 'You are welcome. You can keep talking, try a grounding exercise, or take a break—whatever feels right to you.';
  }
  return 'I want to understand better, and I may not have recognized what you meant. Could you tell me a little more about what is happening or how it is affecting you?';
}

function renderChatView(container) {
  const savedConversations = MindCareState.chatConversations
    .filter(conversation => conversation.messages.some(message => message.sender === 'user'))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  container.innerHTML = `
    <div class="chat-layout">
      <aside class="chat-history-panel" aria-label="Conversation history">
        <div class="history-heading">
          <h2>History</h2>
          <button type="button" class="btn-primary new-chat-button" id="new-chat">New chat</button>
        </div>
        <div class="conversation-list">
          ${savedConversations.length
            ? savedConversations.map(conversation => `
              <div class="conversation-item ${conversation.id === MindCareState.activeChatId ? 'active' : ''}">
                <button type="button" class="conversation-open" data-open-chat="${escapeHtml(conversation.id)}">
                  <span class="conversation-title">${escapeHtml(conversation.title || 'Conversation')}</span>
                  <small>${new Date(conversation.updatedAt).toLocaleDateString()}</small>
                </button>
                <button type="button" class="conversation-delete text-action delete-action" data-delete-chat="${escapeHtml(conversation.id)}" aria-label="Delete ${escapeHtml(conversation.title || 'conversation')}">×</button>
              </div>
            `).join('')
            : '<p class="history-empty">Your saved conversations will appear here.</p>'}
        </div>
      </aside>
      <div class="card chat-panel">
        <div class="chat-toolbar">
          <div>
            <span class="chat-status"><span class="status-dot"></span> MindCare companion</span>
            <p class="chat-disclaimer">Automated support, not a therapist or emergency service.</p>
          </div>
          <button type="button" class="text-action delete-action" id="clear-chat">Clear chat</button>
        </div>
        <div class="chat-prompts">
          <button type="button" class="prompt-btn" onclick="sendChatPrompt('I feel stressed and overwhelmed')">I feel stressed</button>
          <button type="button" class="prompt-btn" onclick="sendChatPrompt('I feel sad and want to talk')">I feel low</button>
          <button type="button" class="prompt-btn" onclick="sendChatPrompt('Guide me through a grounding exercise')">Help me ground</button>
        </div>
        <div class="chat-box" id="chat-box" role="log" aria-live="polite" aria-label="Conversation">
          ${MindCareState.chatHistory.map(m => `<div class="msg ${m.sender}"><span class="sr-only">${m.sender === 'ai' ? 'MindCare: ' : 'You: '}</span>${escapeHtml(m.text)}</div>`).join('')}
        </div>
        <form class="input-row" id="chat-form">
          <label class="sr-only" for="chat-input">Your message</label>
          <input type="text" id="chat-input" placeholder="Type a message..." required maxlength="500" autocomplete="off" />
          <button type="submit" class="btn-primary" id="chat-send">Send</button>
        </form>
        <p class="chat-hint">Press Enter to send. Avoid sharing identifying or highly sensitive information.</p>
      </div>
    </div>
  `;

  const chatBox = document.getElementById('chat-box');
  chatBox.scrollTop = chatBox.scrollHeight;

  document.getElementById('chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = document.getElementById('chat-input');
    submitChatMessage(input.value);
  });
  document.getElementById('new-chat').addEventListener('click', startNewChat);
  document.getElementById('clear-chat').addEventListener('click', clearChat);
  container.querySelectorAll('[data-open-chat]').forEach(button => {
    button.addEventListener('click', () => openChatConversation(button.dataset.openChat));
  });
  container.querySelectorAll('[data-delete-chat]').forEach(button => {
    button.addEventListener('click', () => deleteChatConversation(button.dataset.deleteChat));
  });
}

function submitChatMessage(text) {
  const message = text.trim();
  if (!message) return;

  const conversationId = MindCareState.activeChatId;
  const userId = MindCareAuth.currentUser.id;
  const conversation = MindCareState.chatConversations.find(item => item.id === conversationId);
  if (!conversation) return;
  const requestVersion = conversationRequestVersions.get(conversationId) || 0;
  const container = document.getElementById('view-container');
  if (!container) return;

  MindCareState.chatHistory.push({ sender: 'user', text: message });
  const replyContext = MindCareState.chatHistory.slice(0, -1);
  MindCareState.save();
  renderChatView(container);
  const chatBox = document.getElementById('chat-box');
  const input = document.getElementById('chat-input');
  const sendButton = document.getElementById('chat-send');
  if (!chatBox || !input || !sendButton) return;
  input.disabled = true;
  sendButton.disabled = true;
  chatBox.insertAdjacentHTML('beforeend', '<div class="msg ai typing" id="chat-typing" role="status">Thinking…</div>');
  chatBox.scrollTop = chatBox.scrollHeight;

  window.setTimeout(() => {
    if (!MindCareAuth.currentUser || MindCareAuth.currentUser.id !== userId) return;
    const activeConversation = MindCareState.chatConversations.find(item => item.id === conversationId);
    if (!activeConversation || (conversationRequestVersions.get(conversationId) || 0) !== requestVersion) return;
    const reply = getSupportiveReply(message, replyContext);
    activeConversation.messages.push({ sender: 'ai', text: reply });
    activeConversation.updatedAt = new Date().toISOString();
    if (MindCareState.activeChatId === conversationId) {
      MindCareState.chatHistory = activeConversation.messages;
    }
    MindCareState.save();
    if (MindCareState.activeChatId !== conversationId) return;
    const typing = document.getElementById('chat-typing');
    if (typing) typing.remove();
    chatBox.insertAdjacentHTML('beforeend', `<div class="msg ai">${escapeHtml(reply)}</div>`);
    input.disabled = false;
    sendButton.disabled = false;
    input.focus();
    chatBox.scrollTop = chatBox.scrollHeight;
  }, 450);
}

function sendChatPrompt(text) {
  submitChatMessage(text);
}

function startNewChat() {
  const active = MindCareState.chatConversations.find(item => item.id === MindCareState.activeChatId);
  if (active && !active.messages.some(message => message.sender === 'user')) {
    document.getElementById('chat-input').focus();
    return;
  }
  MindCareState.save();
  const conversation = createChatConversation();
  MindCareState.chatConversations.push(conversation);
  MindCareState.activeChatId = conversation.id;
  MindCareState.chatHistory = conversation.messages;
  MindCareState.save();
  renderChatView(document.getElementById('view-container'));
  document.getElementById('chat-input').focus();
}

function openChatConversation(id) {
  const conversation = MindCareState.chatConversations.find(item => item.id === id);
  if (!conversation || conversation.id === MindCareState.activeChatId) return;
  MindCareState.save();
  MindCareState.activeChatId = conversation.id;
  MindCareState.chatHistory = conversation.messages;
  MindCareState.save();
  renderChatView(document.getElementById('view-container'));
}

function deleteChatConversation(id) {
  const conversation = MindCareState.chatConversations.find(item => item.id === id);
  if (!conversation || !confirm(`Delete "${conversation.title || 'Conversation'}"? This cannot be undone.`)) return;

  MindCareState.chatConversations = MindCareState.chatConversations.filter(item => item.id !== id);
  if (MindCareState.activeChatId === id) {
    const remaining = MindCareState.chatConversations
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    const next = remaining[0] || createChatConversation();
    if (!remaining.length) MindCareState.chatConversations.push(next);
    MindCareState.activeChatId = next.id;
    MindCareState.chatHistory = next.messages;
  }
  MindCareState.save();
  renderChatView(document.getElementById('view-container'));
}

function clearChat() {
  if (!confirm('Clear messages in this conversation?')) return;
  const conversationId = MindCareState.activeChatId;
  conversationRequestVersions.set(conversationId, (conversationRequestVersions.get(conversationId) || 0) + 1);
  MindCareState.chatHistory = [{ sender: 'ai', text: chatWelcomeMessage }];
  MindCareState.save();
  renderChatView(document.getElementById('view-container'));
}
