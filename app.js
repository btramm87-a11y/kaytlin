(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const read = (key, fallback) => {
    try { const value = JSON.parse(localStorage.getItem(`kaytlin-${key}`)); return value ?? fallback; }
    catch { return fallback; }
  };
  const write = (key, value) => localStorage.setItem(`kaytlin-${key}`, JSON.stringify(value));
  let tasks = read('tasks', []);
  let steps = read('steps', [
    { text: 'Review one set of class notes', done: false },
    { text: 'Complete a 25-minute focus session', done: false },
    { text: 'Write down one question to ask', done: false }
  ]);
  let mood = read('mood', '');
  let goal = read('goal', 'Build a steady study routine');
  let selectedCheckinMood = mood;

  const now = new Date();
  const dateLong = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(now);
  const dateWeekday = new Intl.DateTimeFormat('en', { weekday: 'long' }).format(now).toUpperCase();
  $('#today-date').textContent = `YOUR ${dateWeekday}`;
  $('.welcome-card .eyebrow').textContent = dateLong.toUpperCase();

  function renderTasks() {
    const todayList = $('#today-task-list');
    const allList = $('#all-task-list');
    const html = tasks.map((task, index) => {
      const details = [task.subject, task.due ? `Due ${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${task.due}T00:00:00Z`))}` : ''].filter(Boolean).join(' · ');
      return `<li class="task-row ${task.done ? 'done' : ''}"><button class="task-toggle" data-task-toggle="${index}" aria-label="${task.done ? 'Mark incomplete' : 'Mark complete'}">${task.done ? '✓' : ''}</button><span class="task-text">${escapeHtml(task.text)}${details ? `<small class="task-meta">${escapeHtml(details)}</small>` : ''}</span><button class="task-delete" data-task-delete="${index}" aria-label="Delete assignment">×</button></li>`;
    }).join('');
    todayList.innerHTML = html;
    allList.innerHTML = html;
    $('#task-empty').hidden = tasks.length > 0;
    $('#all-task-empty').hidden = tasks.length > 0;
    $('#nav-count').textContent = tasks.filter(item => !item.done).length;
  }
  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function renderGoals() {
    $('#goal-heading').textContent = goal;
    $('#today-goal').textContent = `${goal.charAt(0).toUpperCase()}${goal.slice(1)}.`;
    $('#goal-steps').innerHTML = steps.map((step, index) => `<label class="goal-step ${step.done ? 'done' : ''}"><input type="checkbox" data-step="${index}" ${step.done ? 'checked' : ''}><span>${escapeHtml(step.text)}</span></label>`).join('');
    const done = steps.filter(step => step.done).length;
    const percent = steps.length ? `${done / steps.length * 100}%` : '0%';
    $('#goal-progress-bar').style.width = percent;
    $('#goal-progress-bar-large').style.width = percent;
    $('#goal-progress-text').textContent = `${done} of ${steps.length} small steps`;
    $('#goal-progress-text-large').textContent = `${done} of ${steps.length} steps complete`;
  }
  function setMood(value) {
    mood = value;
    selectedCheckinMood = value;
    write('mood', mood);
    $$('[data-mood]').forEach(button => button.classList.toggle('selected', button.dataset.mood === mood));
    $('#mood-result').textContent = mood ? `Today feels ${mood.toLowerCase()}. Thanks for checking in.` : 'There is no wrong way to feel today.';
  }
  function showView(name) {
    $$('.view-panel').forEach(panel => panel.classList.toggle('active', panel.id === `view-${name}`));
    $$('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === name));
    const titles = { assistant: 'Ask Kaytlin', today: 'Your study plan', tasks: 'Assignments & study tasks', goals: 'Study goals', checkin: 'Focus check-in', notes: 'Study notes' };
    $('#view-title').textContent = titles[name] || titles.today;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  renderTasks();
  renderGoals();
  setMood(mood);
  $('#assistant-greeting-time').textContent = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(now);
  $('#quick-note').value = read('quick-note', '');
  $('#long-note').value = read('long-note', '');
  $('#checkin-note').value = read('checkin-note', '');
  const history = read('checkin-history', []);
  $('#checkin-history').textContent = history.length ? `Previous check-ins: ${history.slice(-3).map(item => `${item.date} · ${item.mood}`).join('  /  ')}` : '';

  $$('[data-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
  $$('[data-jump]').forEach(button => button.addEventListener('click', () => showView(button.dataset.jump)));
  const chatMessages = $('#chat-messages');
  function addChatMessage(role, text) {
    const row = document.createElement('div');
    row.className = `chat-message ${role === 'user' ? 'user-message' : 'assistant-message'}`;
    const avatar = document.createElement('div'); avatar.className = 'chat-avatar'; avatar.textContent = role === 'user' ? 'Y' : 'k';
    const bubble = document.createElement('div'); bubble.className = 'chat-bubble';
    const name = document.createElement('b'); name.textContent = role === 'user' ? 'You' : 'Kaytlin';
    const body = document.createElement('p'); body.textContent = text;
    const time = document.createElement('small'); time.textContent = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date());
    bubble.append(name, body, time); row.append(avatar, bubble); chatMessages.append(row); chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  function assistantReply(question) {
    const q = question.toLowerCase();
    const openTasks = tasks.filter(task => !task.done);
    if (/first|priority|prioriti|what should|start/.test(q)) {
      if (!openTasks.length) return 'Let’s choose one small starting point. Add your assignments with their due dates, and I can help you decide what to tackle first. For now, pick the class that feels most urgent and study it for 20 minutes.';
      const sorted = [...openTasks].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
      const first = sorted[0];
      return `A good first step is “${first.text}”${first.subject ? ` for ${first.subject}` : ''}${first.due ? `, due ${new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${first.due}T00:00:00Z`))}` : ''}. Work on it for 25 minutes, then take a short break and check what remains.`;
    }
    if (/plan|today|schedule|study time/.test(q)) {
      if (!openTasks.length) return 'Here’s a simple plan: 1) Choose one subject and review your notes for 20 minutes. 2) Write down the part that still feels unclear. 3) Take a short break, then do one practice question. Add your real assignments and deadlines so the plan can reflect them.';
      const lines = [...openTasks].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 3).map((task, index) => `${index + 1}. ${task.text}${task.subject ? ` (${task.subject})` : ''}${task.due ? ` — due ${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${task.due}T00:00:00Z`))}` : ''}`).join('\n');
      return `Let’s keep today manageable. Start with the earliest open assignment, then take a 5-minute break before the next one. Your current list:\n${lines}\n\nTry one focused 25-minute session, then reassess your energy.`;
    }
    if (/break|steps|overwhelm|big assignment/.test(q)) return 'Try this four-step approach:\n1. Read the instructions and underline the deliverable.\n2. Gather the notes or sources you already have.\n3. Make a rough outline or solve one example.\n4. Review what is missing and choose the next 20-minute task.\n\nIf you share the subject and due date, I can help make the steps more specific.';
    if (/exam|test|quiz|remember|memor/.test(q)) return 'For a test, use short active-recall rounds: review one small topic, close your notes, and write what you remember. Check the gaps, then try a practice question. Which subject or topic are you preparing for?';
    return `I can help you make a study plan, break an assignment into smaller steps, or decide what to focus on first. Your current list has ${openTasks.length} unfinished ${openTasks.length === 1 ? 'assignment' : 'assignments'}. Tell me the subject, deadline, or part you’re stuck on and we can shape a useful next step.`;
  }
  $('#assistant-form').addEventListener('submit', event => {
    event.preventDefault(); const field = $('#assistant-input'); const question = field.value.trim(); if (!question) return;
    addChatMessage('user', question); field.value = '';
    window.setTimeout(() => addChatMessage('assistant', assistantReply(question)), 280);
  });
  $$('[data-prompt]').forEach(button => button.addEventListener('click', () => { $('#assistant-input').value = button.dataset.prompt; $('#assistant-input').focus(); }));
  $$('[data-form="task"]').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault();
    const input = $('input[name="task"]', form);
    const value = input.value.trim();
    if (!value) return;
    const subject = $('input[name="subject"]', form)?.value.trim() || '';
    const due = $('input[name="due"]', form)?.value || '';
    tasks.unshift({ text: value, subject, due, done: false });
    write('tasks', tasks);
    renderTasks();
    form.reset();
  }));
  document.addEventListener('click', event => {
    const toggle = event.target.closest('[data-task-toggle]');
    const remove = event.target.closest('[data-task-delete]');
    const moodButton = event.target.closest('[data-mood]');
    if (toggle) {
      const index = Number(toggle.dataset.taskToggle); tasks[index].done = !tasks[index].done; write('tasks', tasks); renderTasks();
    }
    if (remove) {
      tasks.splice(Number(remove.dataset.taskDelete), 1); write('tasks', tasks); renderTasks();
    }
    if (moodButton) { selectedCheckinMood = moodButton.dataset.mood; setMood(selectedCheckinMood); }
  });
  $('#goal-steps').addEventListener('change', event => {
    if (!event.target.matches('[data-step]')) return;
    steps[Number(event.target.dataset.step)].done = event.target.checked; write('steps', steps); renderGoals();
  });
  $('#goal-form').addEventListener('submit', event => {
    event.preventDefault(); const input = $('input[name="step"]', event.currentTarget); const value = input.value.trim();
    if (!value) return; steps.push({ text: value, done: false }); write('steps', steps); renderGoals(); event.currentTarget.reset();
  });
  $('#edit-goal').addEventListener('click', () => {
    const next = window.prompt('What study goal would you like to keep in view?', goal);
    if (next?.trim()) { goal = next.trim(); write('goal', goal); renderGoals(); }
  });
  function saveText(id, key, statusId) {
    const field = $(`#${id}`); let timer;
    field.addEventListener('input', () => {
      $(`#${statusId}`).textContent = 'Saving…'; clearTimeout(timer);
      timer = setTimeout(() => { write(key, field.value); $(`#${statusId}`).textContent = 'Saved on this device'; }, 250);
    });
  }
  saveText('quick-note', 'quick-note', 'note-status');
  saveText('long-note', 'long-note', 'long-note-status');
  $('#checkin-note').addEventListener('input', event => write('checkin-note', event.target.value));
  $('#save-checkin').addEventListener('click', () => {
    const historyItems = read('checkin-history', []);
    historyItems.push({ date: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(now), mood: selectedCheckinMood || 'No mood selected', note: $('#checkin-note').value.trim() });
    write('checkin-history', historyItems);
    $('#checkin-history').textContent = `Saved for today. Recent check-ins: ${historyItems.slice(-3).map(item => `${item.date} · ${item.mood}`).join('  /  ')}`;
    $('#save-checkin').innerHTML = 'Focus check-in saved <span>✓</span>';
    setTimeout(() => { $('#save-checkin').innerHTML = 'Save focus check-in <span>→</span>'; }, 1800);
  });
})();
