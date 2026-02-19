document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    let notes = JSON.parse(localStorage.getItem('smartNotes')) || [];
    let currentCategory = 'All';
    let activeNoteId = null;
    let isRecording = false;

    // --- DOM Elements ---
    const elements = {
        addBtn: document.getElementById('add-note-btn'),
        categoryList: document.getElementById('category-list'),
        tagList: document.getElementById('tag-list'),
        searchInput: document.getElementById('search-input'),
        notesContainer: document.getElementById('notes-container'),

        // Panels
        editorPanel: document.getElementById('editor-panel'),
        editorContent: document.getElementById('editor-content'),
        emptyState: document.getElementById('empty-state'),
        notesListPanel: document.getElementById('notes-list-panel'),

        // Editor Inputs
        titleInput: document.getElementById('note-title'),
        contentInput: document.getElementById('note-content'),
        categoryBadge: document.getElementById('note-category-badge'),
        dateDisplay: document.getElementById('note-date'),

        // Action Buttons
        micBtn: document.getElementById('mic-btn'),
        deleteBtn: document.getElementById('delete-btn'),
        saveIndicator: document.getElementById('last-saved'),

        // Theme
        themeToggle: document.getElementById('theme-toggle'),
    };

    // --- Categorization Logic ---
    const KEYWORDS = {
        Work: ['meeting', 'deadline', 'client', 'project', 'boss', 'email', 'report', 'code', 'bug', 'ticket', 'jira'],
        Personal: ['gym', 'recipe', 'home', 'family', 'birthday', 'groceries', 'movie', 'book', 'health'],
        Finance: ['budget', 'salary', 'tax', 'bill', 'payment', 'price', 'cost', 'money', 'invest'],
        Study: ['exam', 'class', 'homework', 'research', 'paper', 'grade', 'learn', 'study', 'thesis'],
        Ideas: ['app', 'startup', 'product', 'design', 'concept', 'invention', 'feature', 'ui/ux']
    };

    function determineCategory(text) {
        text = text.toLowerCase();
        for (const [category, words] of Object.entries(KEYWORDS)) {
            if (words.some(word => text.includes(word))) {
                return category;
            }
        }
        return 'Other';
    }

    // --- Helper Functions ---
    function saveToLocale() {
        localStorage.setItem('smartNotes', JSON.stringify(notes));
    }

    function formatDate(isoString) {
        // "Oct 24, 2:30 PM"
        return new Date(isoString).toLocaleString('en-US', {
            month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
        });
    }

    function renderNotes() {
        elements.notesContainer.innerHTML = '';

        const filtered = notes.filter(note => {
            const matchesCategory = currentCategory === 'All' || note.category === currentCategory;
            const searchTerm = elements.searchInput.value.toLowerCase();
            const matchesSearch = note.title.toLowerCase().includes(searchTerm) ||
                note.content.toLowerCase().includes(searchTerm);
            return matchesCategory && matchesSearch;
        }).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

        if (filtered.length === 0) {
            elements.notesContainer.innerHTML = `
                <div style="text-align: center; color: var(--text-tertiary); margin-top: 40px;">
                    <p>No notes found.</p>
                </div>`;
            return;
        }

        filtered.forEach(note => {
            const card = document.createElement('div');
            card.className = `note-card ${activeNoteId === note.id ? 'active' : ''}`; // Add active class if selected
            if (activeNoteId === note.id) {
                card.style.borderColor = 'var(--accent-primary)';
                card.style.background = 'var(--bg-card-hover)';
            }

            card.innerHTML = `
                <h4>${highlightText(note.title, elements.searchInput.value) || 'Untitled'}</h4>
                <p>${highlightText(note.content, elements.searchInput.value) || 'No additional text...'}</p>
                <div class="note-meta">
                    <span class="badge">${note.category}</span>
                    <span class="date">${formatDate(note.updatedAt)}</span>
                </div>
            `;

            card.onclick = () => openNote(note.id);
            elements.notesContainer.appendChild(card);
        });
    }

    function highlightText(text, query) {
        if (!query) return text;
        const regex = new RegExp(`(${query})`, 'gi');
        // Use a styled span for highlight
        return text.replace(regex, '<span style="background: #fef08a; color: #854d0e;">$1</span>');
    }

    // --- Actions ---
    function createNote() {
        const newNote = {
            id: Date.now().toString(),
            title: '',
            content: '',
            category: 'Other',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        notes.unshift(newNote);
        saveToLocale();
        openNote(newNote.id);
        renderNotes();
    }

    function openNote(id) {
        activeNoteId = id;
        const note = notes.find(n => n.id === id);
        if (!note) return;

        // UI Transition
        elements.emptyState.style.display = 'none';
        elements.editorContent.style.display = 'flex';

        // Mobile Handling
        if (window.innerWidth < 768) {
            elements.editorPanel.classList.add('open');
        }

        // Populate Editor
        elements.titleInput.value = note.title;
        elements.contentInput.value = note.content;
        updateBadge(note.category);
        elements.dateDisplay.textContent = `Edited ${formatDate(note.updatedAt)}`;

        // Update selection in list without re-rendering everything if possible, 
        // but renderNotes is fast enough for now to show active border.
        renderNotes();
    }

    function updateBadge(category) {
        elements.categoryBadge.textContent = category;
        // Optionally style badge color based on category here if not using css class
    }

    function updateActiveNode() {
        if (!activeNoteId) return;

        const noteIndex = notes.findIndex(n => n.id === activeNoteId);
        if (noteIndex === -1) return;

        const updatedNote = { ...notes[noteIndex] };
        updatedNote.title = elements.titleInput.value;
        updatedNote.content = elements.contentInput.value;
        updatedNote.updatedAt = new Date().toISOString();

        // Auto-categorize
        const textToAnalyze = (updatedNote.title + ' ' + updatedNote.content).trim();
        if (textToAnalyze.length > 5) {
            const newCat = determineCategory(textToAnalyze);
            updatedNote.category = newCat;
            updateBadge(newCat);
        }

        notes[noteIndex] = updatedNote;
        saveToLocale();

        elements.saveIndicator.textContent = 'Saving...';
        setTimeout(() => elements.saveIndicator.textContent = 'Saved', 500);

        // Debounce list update to avoid jumping UI while typing?
        // For now, let's NOT re-render list on every keystroke, only on blur or specific intervals.
        // Or just update the specific card DOM element if we want to be fancy.
        // For simple MVP: Just save. Re-render list when we search or switch.
    }

    // --- Deletion ---
    function deleteActiveNote() {
        if (!activeNoteId) return;
        // High-end apps don't usually confirm, they have "Undo". But for safety:
        if (confirm('Delete this note?')) {
            notes = notes.filter(n => n.id !== activeNoteId);
            saveToLocale();

            // Return to empty state
            activeNoteId = null;
            elements.editorContent.style.display = 'none';
            elements.emptyState.style.display = 'flex';
            if (window.innerWidth < 768) elements.editorPanel.classList.remove('open');

            renderNotes();
        }
    }

    // --- Speech Recognition ---
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isRecording = true;
            elements.micBtn.style.color = 'var(--danger)';
        };

        recognition.onend = () => {
            isRecording = false;
            elements.micBtn.style.color = 'inherit';
        };

        recognition.onresult = (event) => {
            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                }
            }
            if (finalTranscript) {
                const currentVal = elements.contentInput.value;
                elements.contentInput.value = currentVal + (currentVal ? ' ' : '') + finalTranscript;
                updateActiveNode();
            }
        };

        elements.micBtn.addEventListener('click', () => {
            if (isRecording) recognition.stop();
            else recognition.start();
        });
    } else {
        elements.micBtn.style.display = 'none';
    }

    // --- Event Listeners ---
    elements.addBtn.addEventListener('click', createNote);
    elements.deleteBtn.addEventListener('click', deleteActiveNote);

    // Autosave triggers
    elements.titleInput.addEventListener('input', updateActiveNode);
    elements.contentInput.addEventListener('input', updateActiveNode);
    // Update list title on blur to avoid jitter
    elements.titleInput.addEventListener('blur', renderNotes);
    elements.contentInput.addEventListener('blur', renderNotes);

    elements.searchInput.addEventListener('input', renderNotes);

    // Shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'k') {
            e.preventDefault();
            elements.searchInput.focus();
        }
    });

    // Category Filtering
    [elements.categoryList, elements.tagList].forEach(list => {
        if (!list) return;
        list.addEventListener('click', (e) => {
            const li = e.target.closest('li');
            if (!li) return;

            // Remove active from both lists
            document.querySelectorAll('.sidebar li').forEach(el => el.classList.remove('active'));
            li.classList.add('active');

            currentCategory = li.dataset.category;
            document.getElementById('current-category-title').textContent =
                currentCategory === 'All' ? 'All Notes' : currentCategory;

            renderNotes();
        });
    });

    // Theme Logic
    function initTheme() {
        const saved = localStorage.getItem('theme');
        if (saved) {
            document.body.setAttribute('data-theme', saved);
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            document.body.setAttribute('data-theme', 'dark');
        }
        updateThemeIcon();
    }

    function updateThemeIcon() {
        const isDark = document.body.getAttribute('data-theme') === 'dark';
        elements.themeToggle.innerHTML = isDark ?
            '<i class="fa-regular fa-sun"></i>' :
            '<i class="fa-regular fa-moon"></i>';
    }

    elements.themeToggle.addEventListener('click', () => {
        const current = document.body.getAttribute('data-theme');
        const newTheme = current === 'dark' ? 'light' : 'dark';
        document.body.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeIcon();
    });

    // Init
    initTheme();
    renderNotes();
});
