/* ============================================================
   Smart Task Manager — script.js
   Handles CRUD, localStorage persistence, and UI updates
   ============================================================ */

(() => {
  'use strict';

  // ── Constants ──
  const STORAGE_KEY = 'taskflow_tasks';

  // ── DOM References ──
  const taskForm        = document.getElementById('task-form');
  const taskInput       = document.getElementById('task-input');
  const pendingList     = document.getElementById('pending-list');
  const completedList   = document.getElementById('completed-list');
  const countTotal      = document.getElementById('count-total');
  const countPending    = document.getElementById('count-pending');
  const countDone       = document.getElementById('count-done');
  const progressRing    = document.getElementById('progress-ring-fill');
  const progressText    = document.getElementById('progress-text');
  const emptyPending    = document.getElementById('empty-pending');
  const emptyCompleted  = document.getElementById('empty-completed');
  const clearCompletedBtn = document.getElementById('clear-completed-btn');

  // ── State ──
  let tasks = loadTasks();

  // ── Init ──
  renderAll();

  // ── Event Listeners ──
  taskForm.addEventListener('submit', handleAddTask);
  clearCompletedBtn.addEventListener('click', handleClearCompleted);

  // ── Handlers ──

  function handleAddTask(e) {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (!text) {
      taskInput.parentElement.classList.add('shake');
      taskInput.parentElement.addEventListener('animationend', () => {
        taskInput.parentElement.classList.remove('shake');
      }, { once: true });
      return;
    }

    const task = {
      id: generateId(),
      text,
      completed: false,
      createdAt: Date.now(),
    };

    tasks.unshift(task);
    saveTasks();
    renderAll();
    taskInput.value = '';
    taskInput.focus();
  }

  function handleToggle(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed) {
      task.completedAt = Date.now();
    } else {
      delete task.completedAt;
    }
    saveTasks();
    renderAll();
  }

  function handleDelete(id) {
    const el = document.querySelector(`[data-task-id="${id}"]`);
    if (el) {
      el.classList.add('removing');
      el.addEventListener('animationend', () => {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        renderAll();
      }, { once: true });
    } else {
      tasks = tasks.filter(t => t.id !== id);
      saveTasks();
      renderAll();
    }
  }

  function handleClearCompleted() {
    const completedItems = completedList.querySelectorAll('.task-item');
    if (completedItems.length === 0) {
      tasks = tasks.filter(t => !t.completed);
      saveTasks();
      renderAll();
      return;
    }

    completedItems.forEach((el, i) => {
      setTimeout(() => el.classList.add('removing'), i * 50);
    });

    const last = completedItems[completedItems.length - 1];
    last.addEventListener('animationend', () => {
      tasks = tasks.filter(t => !t.completed);
      saveTasks();
      renderAll();
    }, { once: true });
  }

  // ── Rendering ──

  function renderAll() {
    const pending   = tasks.filter(t => !t.completed);
    const completed = tasks.filter(t => t.completed);

    // Sort: pending by newest first, completed by most recently completed first
    pending.sort((a, b) => b.createdAt - a.createdAt);
    completed.sort((a, b) => (b.completedAt || b.createdAt) - (a.completedAt || a.createdAt));

    renderList(pendingList, pending, false);
    renderList(completedList, completed, true);
    updateStats(pending.length, completed.length);
    toggleEmpty(emptyPending, pending.length === 0);
    toggleEmpty(emptyCompleted, completed.length === 0);
    clearCompletedBtn.style.display = completed.length > 0 ? '' : 'none';
  }

  function renderList(container, items, isCompleted) {
    container.innerHTML = '';
    items.forEach((task, index) => {
      const li = createTaskElement(task, isCompleted);
      li.style.animationDelay = `${index * 0.04}s`;
      container.appendChild(li);
    });
  }

  function createTaskElement(task, isCompleted) {
    const li = document.createElement('li');
    li.className = `task-item${isCompleted ? ' completed' : ''}`;
    li.setAttribute('data-task-id', task.id);
    li.setAttribute('role', 'listitem');

    li.innerHTML = `
      <label class="task-checkbox">
        <input type="checkbox" ${isCompleted ? 'checked' : ''} aria-label="Mark task as ${isCompleted ? 'pending' : 'completed'}" />
        <span class="checkmark">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </span>
      </label>
      <span class="task-text">${escapeHtml(task.text)}</span>
      <span class="task-time">${formatTime(task.createdAt)}</span>
      <button class="delete-btn" aria-label="Delete task">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
          <path d="M10 11v6"/>
          <path d="M14 11v6"/>
          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
        </svg>
      </button>
    `;

    // Toggle
    const checkbox = li.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', () => {
      if (!isCompleted) {
        li.classList.add('confetti-pop');
      }
      setTimeout(() => handleToggle(task.id), isCompleted ? 0 : 250);
    });

    // Delete
    const deleteBtn = li.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleDelete(task.id);
    });

    return li;
  }

  function updateStats(pendingCount, completedCount) {
    const total = pendingCount + completedCount;
    animateNumber(countTotal, total);
    animateNumber(countPending, pendingCount);
    animateNumber(countDone, completedCount);

    // Progress ring
    const circumference = 2 * Math.PI * 14; // r = 14
    const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    const offset = circumference - (percent / 100) * circumference;
    progressRing.style.strokeDashoffset = offset;
    progressText.textContent = `${percent}%`;
  }

  function animateNumber(el, target) {
    const current = parseInt(el.textContent, 10) || 0;
    if (current === target) return;

    const duration = 300;
    const start = performance.now();

    function step(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out quad
      const eased = 1 - (1 - progress) * (1 - progress);
      el.textContent = Math.round(current + (target - current) * eased);
      if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  function toggleEmpty(el, show) {
    el.classList.toggle('hidden', !show);
  }

  // ── Persistence ──

  function loadTasks() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Storage full or unavailable — fail silently
    }
  }

  // ── Utilities ──

  function generateId() {
    return `task_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
})();
