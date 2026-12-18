function renderJournalView(container) {
  container.innerHTML = `
    <div class="card" style="margin-bottom: 24px;">
      <h3 style="margin-bottom: 12px;">New Journal Entry</h3>
      <input type="text" id="journal-title" placeholder="Entry title..." style="margin-bottom: 10px;" />
      <textarea id="journal-body" rows="4" placeholder="Write your thoughts freely..." style="margin-bottom: 12px;"></textarea>
      <button class="btn-primary" onclick="saveJournal()">Save Entry</button>
    </div>

    <div style="display: grid; gap: 14px;">
      ${MindCareState.journals.map((j, idx) => `
        <div class="card">
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <h4 style="color: var(--primary-dark);">${escapeHtml(j.title)}</h4>
            <small style="color: var(--text-muted);">${j.date} · <a href="#" onclick="deleteJournal(${idx}); return false;" style="color: #c0392b;">Delete</a></small>
          </div>
          <p style="color: var(--text-muted); white-space: pre-line;">${escapeHtml(j.body)}</p>
        </div>
      `).join('')}
    </div>
  `;
}

function saveJournal() {
  const title = document.getElementById('journal-title').value.trim() || 'Untitled Reflection';
  const body = document.getElementById('journal-body').value.trim();
  if (!body) return alert('Please write something before saving.');

  MindCareState.journals.unshift({ title, body, date: new Date().toLocaleDateString() });
  MindCareState.save();
  renderJournalView(document.getElementById('view-container'));
}

function deleteJournal(index) {
  MindCareState.journals.splice(index, 1);
  MindCareState.save();
  renderJournalView(document.getElementById('view-container'));
}