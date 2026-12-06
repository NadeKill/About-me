const STORAGE_KEY = "about-me-study-planner-tasks";
const taskForm = document.querySelector("#task-form");
const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const emptyTitle = document.querySelector("#empty-title");
const emptyCopy = document.querySelector("#empty-copy");
const statusMessage = document.querySelector("#status-message");
const searchInput = document.querySelector("#search-tasks");
const statusFilter = document.querySelector("#status-filter");
const subjectFilter = document.querySelector("#subject-filter");
const cancelEditButton = document.querySelector("#cancel-edit");
const saveButton = document.querySelector("#save-button");
const taskTitleInput = document.querySelector("#task-title");
const taskSubjectInput = document.querySelector("#task-subject");

let tasks = loadTasks();
let editingId = null;

function loadTasks() {
  try {
    const storedTasks = localStorage.getItem(STORAGE_KEY);
    if (!storedTasks) return [];

    const parsedTasks = JSON.parse(storedTasks);
    if (!Array.isArray(parsedTasks) || !parsedTasks.every(isValidTask)) {
      throw new Error("Saved study tasks have an unexpected format.");
    }
    return parsedTasks;
  } catch (error) {
    statusMessage.textContent = "Your saved tasks could not be loaded. Add a task to start a fresh list.";
    console.error("Study planner could not load saved tasks:", error);
    return [];
  }
}

function isValidTask(task) {
  return task !== null
    && typeof task === "object"
    && typeof task.id === "string"
    && typeof task.title === "string"
    && typeof task.subject === "string"
    && typeof task.dueDate === "string"
    && ["low", "medium", "high"].includes(task.priority)
    && typeof task.completed === "boolean";
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    statusMessage.textContent = "";
    return true;
  } catch (error) {
    statusMessage.textContent = "Changes are visible, but this browser could not save them on this device.";
    console.error("Study planner could not save tasks:", error);
    return false;
  }
}

function makeTaskId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDueDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" })
    .format(new Date(year, month - 1, day));
}

function updateSubjectOptions() {
  const selectedSubject = subjectFilter.value;
  const subjects = [...new Set(tasks.map((task) => task.subject.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  subjectFilter.replaceChildren(new Option("All subjects", "all"));
  subjects.forEach((subject) => subjectFilter.add(new Option(subject, subject)));
  subjectFilter.value = subjects.includes(selectedSubject) ? selectedSubject : "all";
}

function getVisibleTasks() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  return tasks
    .filter((task) => {
      const matchesStatus = statusFilter.value === "all"
        || (statusFilter.value === "completed" ? task.completed : !task.completed);
      const matchesSubject = subjectFilter.value === "all" || task.subject.trim() === subjectFilter.value;
      const matchesSearch = !query
        || task.title.toLocaleLowerCase().includes(query)
        || task.subject.toLocaleLowerCase().includes(query);
      return matchesStatus && matchesSubject && matchesSearch;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate !== b.dueDate) return a.dueDate ? -1 : 1;
      return ["high", "medium", "low"].indexOf(a.priority) - ["high", "medium", "low"].indexOf(b.priority);
    });
}

function createTaskCard(task) {
  const card = document.createElement("article");
  card.className = `task-card${task.completed ? " is-complete" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-check";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.title}`);
  checkbox.dataset.action = "toggle";
  checkbox.dataset.id = task.id;

  const content = document.createElement("div");
  content.className = "task-content";
  const title = document.createElement("p");
  title.className = "task-title";
  title.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";
  const subject = document.createElement("span");
  subject.className = "subject-tag";
  subject.textContent = task.subject;
  meta.append(subject);

  if (task.dueDate) {
    const due = document.createElement("span");
    due.className = "due-date";
    due.textContent = `Due ${formatDueDate(task.dueDate)}`;
    if (!task.completed && task.dueDate < localDateString()) due.classList.add("is-overdue");
    else if (!task.completed && task.dueDate === localDateString()) due.classList.add("is-today");
    meta.append(due);
  }

  content.append(title, meta);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const priority = document.createElement("span");
  priority.className = `priority priority-${task.priority}`;
  priority.textContent = task.priority;
  const editButton = document.createElement("button");
  editButton.className = "icon-button";
  editButton.type = "button";
  editButton.textContent = "✎";
  editButton.setAttribute("aria-label", `Edit ${task.title}`);
  editButton.dataset.action = "edit";
  editButton.dataset.id = task.id;
  const deleteButton = document.createElement("button");
  deleteButton.className = "icon-button delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Delete ${task.title}`);
  deleteButton.dataset.action = "delete";
  deleteButton.dataset.id = task.id;
  actions.append(priority, editButton, deleteButton);

  card.append(checkbox, content, actions);
  return card;
}

function render() {
  updateSubjectOptions();
  const visibleTasks = getVisibleTasks();
  taskList.replaceChildren(...visibleTasks.map(createTaskCard));
  emptyState.hidden = visibleTasks.length > 0;
  document.querySelector("#visible-count").textContent = `${visibleTasks.length} ${visibleTasks.length === 1 ? "task" : "tasks"}`;

  const completedCount = tasks.filter((task) => task.completed).length;
  document.querySelector("#total-count").textContent = String(tasks.length);
  document.querySelector("#completed-count").textContent = String(completedCount);
  document.querySelector("#today-count").textContent = String(tasks.filter((task) => !task.completed && task.dueDate === localDateString()).length);

  if (tasks.length > 0 && visibleTasks.length === 0) {
    emptyTitle.textContent = "No tasks found";
    emptyCopy.textContent = "Try another search or change your filters.";
  } else {
    emptyTitle.textContent = "A fresh start";
    emptyCopy.textContent = "Add your first study task and make today count.";
  }
}

function resetForm() {
  taskForm.reset();
  editingId = null;
  document.querySelector("#form-heading").textContent = "Add a task";
  document.querySelector("#form-eyebrow").textContent = "PLAN AHEAD";
  saveButton.innerHTML = "<span aria-hidden=\"true\">＋</span> Add task";
  cancelEditButton.hidden = true;
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!taskForm.reportValidity()) return;

  const formData = new FormData(taskForm);
  const taskData = {
    title: String(formData.get("title")).trim(),
    subject: String(formData.get("subject")).trim(),
    dueDate: String(formData.get("dueDate")),
    priority: String(formData.get("priority")),
  };
  if (!taskData.title || !taskData.subject) return;

  if (editingId) {
    tasks = tasks.map((task) => task.id === editingId ? { ...task, ...taskData } : task);
  } else {
    tasks.push({ id: makeTaskId(), ...taskData, completed: false });
  }

  saveTasks();
  resetForm();
  render();
  taskTitleInput.focus();
});

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const task = tasks.find((item) => item.id === button.dataset.id);
  if (!task) return;

  if (button.dataset.action === "edit") {
    editingId = task.id;
    taskTitleInput.value = task.title;
    taskSubjectInput.value = task.subject;
    taskForm.elements.dueDate.value = task.dueDate;
    taskForm.elements.priority.value = task.priority;
    document.querySelector("#form-heading").textContent = "Edit task";
    document.querySelector("#form-eyebrow").textContent = "MAKE A CHANGE";
    saveButton.innerHTML = "<span aria-hidden=\"true\">✓</span> Save changes";
    cancelEditButton.hidden = false;
    taskTitleInput.focus();
  } else if (button.dataset.action === "delete") {
    tasks = tasks.filter((item) => item.id !== task.id);
    if (editingId === task.id) resetForm();
    saveTasks();
    render();
  }
});

taskList.addEventListener("change", (event) => {
  const checkbox = event.target.closest('input[data-action="toggle"]');
  if (!checkbox) return;
  tasks = tasks.map((task) => task.id === checkbox.dataset.id
    ? { ...task, completed: checkbox.checked }
    : task);
  saveTasks();
  render();
});

cancelEditButton.addEventListener("click", () => {
  resetForm();
  taskTitleInput.focus();
});

[searchInput, statusFilter, subjectFilter].forEach((control) => {
  control.addEventListener("input", render);
  control.addEventListener("change", render);
});

render();
