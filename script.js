'use strict';

const storageKey = 'skillflow_goals';

const state = {
    goals: [],
    editingGoalId: null,
    confetti: null,
};

const dom = {
    addGoalBtn: document.getElementById('addGoalBtn'),
    shareSummaryBtn: document.getElementById('shareSummaryBtn'),
    goalModal: document.getElementById('goalModal'),
    closeGoalModal: document.getElementById('closeGoalModal'),
    goalForm: document.getElementById('goalForm'),
    stepList: document.getElementById('stepList'),
    addStepBtn: document.getElementById('addStepBtn'),
    cancelGoalBtn: document.getElementById('cancelGoalBtn'),
    goalList: document.getElementById('goalList'),
    notificationPanel: document.getElementById('notificationPanel'),
    quickLogGoal: document.getElementById('quickLogGoal'),
    quickLogStep: document.getElementById('quickLogStep'),
    quickLogForm: document.getElementById('quickLogForm'),
    quickLogHours: document.getElementById('quickLogHours'),
    quickLogNote: document.getElementById('quickLogNote'),
    goalReminder: document.getElementById('goalReminder'),

    logModal: document.getElementById('logModal'),
    closeLogModal: document.getElementById('closeLogModal'),
    logForm: document.getElementById('logForm'),
    logGoalId: document.getElementById('logGoalId'),
    logStepSelect: document.getElementById('logStepSelect'),
    logHours: document.getElementById('logHours'),
    logNotes: document.getElementById('logNotes'),
    cancelLogBtn: document.getElementById('cancelLogBtn'),

    confettiCanvas: document.getElementById('confettiCanvas'),
};

const $ = (selector, parent = document) => parent.querySelector(selector);

const generateId = () => crypto.randomUUID();

const saveGoals = () => {
    localStorage.setItem(storageKey, JSON.stringify(state.goals));
};

const loadGoals = () => {
    const data = localStorage.getItem(storageKey);
    if (!data) return [];
    try {
        return JSON.parse(data);
    } catch (error) {
        console.error('Failed to parse saved goals', error);
        return [];
    }
};

const formatDate = (iso) => iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';

const getLatestDeadline = (goal) => {
    const deadlines = goal.steps.map(step => step.deadline).filter(Boolean);
    return deadlines.length ? Math.max(...deadlines.map(d => new Date(d).getTime())) : null;
};

const calculateProgress = (goal) => {
    const totalEstimated = goal.steps.reduce((sum, step) => sum + Number(step.estimatedHours || 0), 0);
    const totalLogged = goal.steps.reduce((sum, step) => sum + (step.logs?.reduce((acc, log) => acc + Number(log.hours || 0), 0) || 0), 0);
    const percent = totalEstimated ? Math.min(100, Math.round((totalLogged / totalEstimated) * 100)) : 0;
    return { totalEstimated, totalLogged, percent };
};

const createStepElement = (step = {}) => {
    const wrapper = document.createElement('div');
    wrapper.className = 'step-item';
    wrapper.dataset.stepId = step.id || generateId();
    wrapper.innerHTML = `
        <label class="form__field">
            <span>Step title</span>
            <input type="text" value="${step.title || ''}" required>
        </label>
        <label class="form__field">
            <span>Estimated hours</span>
            <input type="number" min="0.25" step="0.25" value="${step.estimatedHours || ''}" required>
        </label>
        <label class="form__field">
            <span>Deadline</span>
            <input type="date" value="${step.deadline ? step.deadline.split('T')[0] : ''}">
        </label>
        <div class="step-item__actions">
            <button type="button" class="btn-icon" data-action="delete-step" title="Remove step">🗑️</button>
        </div>
    `;
    return wrapper;
};

const openGoalModal = (goal = null) => {
    state.editingGoalId = goal?.id || null;
    dom.goalForm.reset();
    dom.stepList.innerHTML = '';
    $('#goalModalTitle').textContent = goal ? 'Edit goal' : 'Create goal';

    if (goal) {
        $('#goalId').value = goal.id;
        $('#goalTitle').value = goal.title;
        $('#goalDescription').value = goal.description;
        $('#goalHours').value = goal.targetHours;
        dom.goalReminder.value = goal.reminder || '7';
        goal.steps.forEach(step => dom.stepList.append(createStepElement(step)));
    } else {
        dom.goalReminder.value = '7';
    }

    if (!dom.stepList.children.length) {
        dom.stepList.append(createStepElement());
    }

    dom.goalModal.classList.remove('hidden');
};

const closeGoalModal = () => {
    dom.goalModal.classList.add('hidden');
};

const openLogModal = (goalId) => {
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;

    dom.logGoalId.value = goalId;
    dom.logStepSelect.innerHTML = goal.steps.map(step => `<option value="${step.id}">${step.title}</option>`).join('');
    dom.logModal.classList.remove('hidden');
};

const closeLogModal = () => {
    dom.logModal.classList.add('hidden');
    dom.logForm.reset();
};

const readStepsFromForm = () => {
    const steps = [];
    dom.stepList.querySelectorAll('.step-item').forEach(item => {
        const id = item.dataset.stepId;
        const title = $('input[type="text"]', item).value.trim();
        const estimatedHours = Number($('input[type="number"]', item).value || 0);
        const deadlineInput = $('input[type="date"]', item).value;
        const deadline = deadlineInput ? new Date(deadlineInput).toISOString() : null;
        if (!title || !estimatedHours) return;
        steps.push({
            id,
            title,
            estimatedHours,
            deadline,
            logs: state.editingGoalId ? (state.goals.find(g => g.id === state.editingGoalId)?.steps.find(s => s.id === id)?.logs || []) : [],
        });
    });
    return steps;
};

const renderGoals = () => {
    dom.goalList.innerHTML = '';
    const fragment = document.createDocumentFragment();
    const template = document.getElementById('goalCardTemplate');

    state.goals.forEach(goal => {
        const card = template.content.firstElementChild.cloneNode(true);
        $('.goal-card__title', card).textContent = goal.title;
        $('.goal-card__desc', card).textContent = goal.description;

        const donutValue = $('.donut__value', card);
        const donutFg = $('.donut__fg', card);
        const { totalEstimated, totalLogged, percent } = calculateProgress(goal);
        donutValue.textContent = `${percent}%`;
        const circumference = 2 * Math.PI * 54;
        donutFg.style.strokeDasharray = circumference;
        donutFg.style.strokeDashoffset = circumference - (percent / 100) * circumference;

        const latestDeadline = getLatestDeadline(goal);
        const firstDeadline = goal.steps.map(step => step.deadline).filter(Boolean).sort()[0];
        $('.timeline__date--start', card).textContent = firstDeadline ? formatDate(firstDeadline) : 'Start';
        $('.timeline__date--end', card).textContent = latestDeadline ? formatDate(latestDeadline) : 'No deadline';
        const timelineProgress = $('.timeline__progress', card);
        if (latestDeadline) {
            const now = Date.now();
            const totalSpan = new Date(latestDeadline).getTime() - (goal.createdAt || now);
            const elapsed = now - (goal.createdAt || now);
            const width = Math.max(0, Math.min(100, (elapsed / totalSpan) * 100));
            timelineProgress.style.width = `${width}%`;
            $('.timeline__status', card).textContent = elapsed > totalSpan ? 'Deadline exceeded!' : `${Math.max(0, Math.round((totalSpan - elapsed) / (1000 * 60 * 60 * 24)))} days left`;
        } else {
            timelineProgress.style.width = '0%';
            $('.timeline__status', card).textContent = 'No timeline set';
        }

        $('.goal-card__hours', card).innerHTML = `<strong>${totalLogged.toFixed(1)} / ${totalEstimated.toFixed(1)}h</strong>`;
        $('.goal-card__reminder', card).textContent = goal.reminder === 'off' ? 'Reminder off' : `Reminder: every ${goal.reminder} days`;

        card.dataset.goalId = goal.id;
        fragment.append(card);
    });

    dom.goalList.append(fragment);
    updateQuickLogOptions();
};

const updateQuickLogOptions = () => {
    dom.quickLogGoal.innerHTML = '<option value="">Select goal</option>';
    dom.quickLogStep.innerHTML = '<option value="">Select step</option>';
    state.goals.forEach(goal => {
        const option = document.createElement('option');
        option.value = goal.id;
        option.textContent = goal.title;
        dom.quickLogGoal.append(option);
    });
};

const updateQuickLogSteps = (goalId) => {
    dom.quickLogStep.innerHTML = '<option value="">Select step</option>';
    const goal = state.goals.find(g => g.id === goalId);
    if (!goal) return;
    goal.steps.forEach(step => {
        const option = document.createElement('option');
        option.value = step.id;
        option.textContent = step.title;
        dom.quickLogStep.append(option);
    });
};

const showNotification = (message, type = 'info') => {
    const note = document.createElement('div');
    note.className = `notification notification--${type}`;
    note.textContent = message;
    dom.notificationPanel.append(note);
    setTimeout(() => note.remove(), 5000);
};

const celebrate = (message) => {
    showNotification(message, 'success');
    // placeholder for confetti implementation
};

const checkReminders = () => {
    const now = Date.now();
    state.goals.forEach(goal => {
        if (goal.reminder === 'off' || !goal.lastLog) return;
        const intervalMs = Number(goal.reminder) * 24 * 60 * 60 * 1000;
        if (now - new Date(goal.lastLog).getTime() > intervalMs) {
            showNotification(`⏰ You haven't logged anything for "${goal.title}" lately.`, 'warning');
        }
    });
};

const handleGoalFormSubmit = (e) => {
    e.preventDefault();
    const steps = readStepsFromForm();
    if (!steps.length) {
        showNotification('Please add at least one valid step.', 'danger');
        return;
    }

    const goalData = {
        id: state.editingGoalId || generateId(),
        title: $('#goalTitle').value.trim(),
        description: $('#goalDescription').value.trim(),
        targetHours: Number($('#goalHours').value || 0),
        steps,
        reminder: dom.goalReminder.value,
        lastLog: state.editingGoalId ? state.goals.find(g => g.id === state.editingGoalId)?.lastLog : null,
        createdAt: state.editingGoalId ? state.goals.find(g => g.id === state.editingGoalId)?.createdAt : Date.now(),
    };

    if (state.editingGoalId) {
        state.goals = state.goals.map(goal => goal.id === state.editingGoalId ? goalData : goal);
    } else {
        state.goals.push(goalData);
    }

    saveGoals();
    renderGoals();
    closeGoalModal();
};

const handleGoalListClick = (e) => {
    const card = e.target.closest('.goal-card');
    if (!card) return;
    const goalId = card.dataset.goalId;

    if (e.target.closest('[data-action="edit"]')) {
        const goal = state.goals.find(goal => goal.id === goalId);
        if (goal) openGoalModal(goal);
    }

    if (e.target.closest('[data-action="delete"]')) {
        if (confirm('Delete this goal?')) {
            state.goals = state.goals.filter(goal => goal.id !== goalId);
            saveGoals();
            renderGoals();
        }
    }

    if (e.target.closest('[data-action="log"]')) {
        openLogModal(goalId);
    }

    if (e.target.closest('[data-action="share"]')) {
        shareGoalCard(card);
    }
};

const handleQuickLogGoalChange = (e) => {
    updateQuickLogSteps(e.target.value);
};

const handleQuickLogSubmit = (e) => {
    e.preventDefault();
    const goalId = dom.quickLogGoal.value;
    const stepId = dom.quickLogStep.value;
    const hours = Number(dom.quickLogHours.value);
    const notes = dom.quickLogNote.value.trim();

    if (!goalId || !stepId || !hours) {
        showNotification('Please complete the quick log form.', 'danger');
        return;
    }

    addLogEntry(goalId, stepId, hours, notes);
    dom.quickLogForm.reset();
};

const addLogEntry = (goalId, stepId, hours, notes) => {
    const goal = state.goals.find(goal => goal.id === goalId);
    if (!goal) return;
    const step = goal.steps.find(step => step.id === stepId);
    if (!step) return;

    step.logs = step.logs || [];
    step.logs.push({
        id: generateId(),
        hours,
        notes,
        date: new Date().toISOString(),
    });
    goal.lastLog = new Date().toISOString();

    const { totalLogged, totalEstimated } = calculateProgress(goal);
    if (totalLogged >= totalEstimated && totalEstimated > 0) {
        celebrate(`🎉 Goal "${goal.title}" completed!`);
    } else if (step.logs.reduce((sum, log) => sum + Number(log.hours), 0) >= step.estimatedHours) {
        celebrate(`✨ Step "${step.title}" completed!`);
    }

    saveGoals();
    renderGoals();
};

const handleLogFormSubmit = (e) => {
    e.preventDefault();
    const goalId = dom.logGoalId.value;
    const stepId = dom.logStepSelect.value;
    const hours = Number(dom.logHours.value);
    const notes = dom.logNotes.value.trim();

    if (!goalId || !stepId || !hours) {
        showNotification('Please complete the log form.', 'danger');
        return;
    }

    addLogEntry(goalId, stepId, hours, notes);
    closeLogModal();
};

const shareGoalCard = async (card) => {
    try {
        const canvas = await html2canvas(card);
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = 'skillflow-progress.png';
        link.click();
        showNotification('Snapshot ready! Share it anywhere 📤', 'success');
    } catch (error) {
        console.error('Failed to generate shareable image', error);
        showNotification('Unable to create share image right now.', 'danger');
    }
};

const initConfetti = () => {
    const canvas = dom.confettiCanvas;
    const ctx = canvas.getContext('2d');
    let confettiPieces = [];

    const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const createPieces = () => {
        confettiPieces = Array.from({ length: 80 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            size: Math.random() * 8 + 4,
            speed: Math.random() * 3 + 2,
            color: ['#f95f9b', '#7d6bff', '#46d4ff', '#ffb347'][Math.floor(Math.random() * 4)],
        }));
    };
    createPieces();

    const draw = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        confettiPieces.forEach(piece => {
            ctx.fillStyle = piece.color;
            ctx.fillRect(piece.x, piece.y, piece.size, piece.size);
            piece.y += piece.speed;
            if (piece.y > canvas.height) {
                piece.y = -piece.size;
                piece.x = Math.random() * canvas.width;
            }
        });
        requestAnimationFrame(draw);
    };
    draw();

    state.confetti = {
        trigger() {
            createPieces();
        }
    };
};

const init = () => {
    state.goals = loadGoals();
    renderGoals();
    checkReminders();
    initConfetti();

    dom.addGoalBtn.addEventListener('click', () => openGoalModal());
    dom.closeGoalModal.addEventListener('click', closeGoalModal);
    dom.cancelGoalBtn.addEventListener('click', closeGoalModal);
    dom.goalForm.addEventListener('submit', handleGoalFormSubmit);
    dom.addStepBtn.addEventListener('click', () => dom.stepList.append(createStepElement()));
    dom.stepList.addEventListener('click', (e) => {
        if (e.target.closest('[data-action="delete-step"]')) {
            e.target.closest('.step-item').remove();
            if (!dom.stepList.children.length) dom.stepList.append(createStepElement());
        }
    });

    dom.goalList.addEventListener('click', handleGoalListClick);
    dom.quickLogGoal.addEventListener('change', handleQuickLogGoalChange);
    dom.quickLogForm.addEventListener('submit', handleQuickLogSubmit);

    dom.closeLogModal.addEventListener('click', closeLogModal);
    dom.cancelLogBtn.addEventListener('click', closeLogModal);
    dom.logForm.addEventListener('submit', handleLogFormSubmit);
};

document.addEventListener('DOMContentLoaded', init);
