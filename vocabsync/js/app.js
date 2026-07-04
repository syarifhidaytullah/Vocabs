/* ============================================================
   VocabSync — App Controller & UI Logic
   ============================================================ */

import { VocabStorage } from './storage.js';

  // --- DOM Elements ---
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const els = {
    // Form
    vocabForm: $('#vocabForm'),
    wordInput: $('#wordInput'),
    meaningInput: $('#meaningInput'),
    typeInput: $('#typeInput'),
    contextInput: $('#contextInput'),
    submitBtn: $('#submitBtn'),

    // Search
    searchInput: $('#searchInput'),
    clearSearch: $('#clearSearch'),

    // List
    vocabList: $('#vocabList'),
    emptyState: $('#emptyState'),
    noResults: $('#noResults'),
    wordCount: $('#wordCount'),

    // Edit Modal
    editModal: $('#editModal'),
    editForm: $('#editForm'),
    editId: $('#editId'),
    editWord: $('#editWord'),
    editMeaning: $('#editMeaning'),
    editType: $('#editType'),
    editContext: $('#editContext'),
    closeModal: $('#closeModal'),
    cancelEdit: $('#cancelEdit'),

    // Delete Confirm
    confirmOverlay: $('#confirmOverlay'),
    confirmWord: $('#confirmWord'),
    cancelDelete: $('#cancelDelete'),
    confirmDelete: $('#confirmDelete'),

    // Toast
    toastContainer: $('#toastContainer'),
  };

  // --- State ---
  let currentSearchQuery = '';
  let deleteTargetId = null;

  // ============================================================
  // INITIALIZATION
  // ============================================================

  function init() {
    bindEvents();
    renderWords();
    updateWordCount();

    // Listen for storage changes (real-time)
    VocabStorage.onWordsChange(() => {
      renderWords();
      updateWordCount();
    });
  }

  // ============================================================
  // EVENT BINDING
  // ============================================================

  function bindEvents() {
    // Form submit
    els.vocabForm.addEventListener('submit', handleFormSubmit);

    // Search
    els.searchInput.addEventListener('input', debounce(handleSearch, 250));
    els.clearSearch.addEventListener('click', clearSearch);

    // Edit modal
    els.closeModal.addEventListener('click', closeEditModal);
    els.cancelEdit.addEventListener('click', closeEditModal);
    els.editForm.addEventListener('submit', handleEditSubmit);
    els.editModal.addEventListener('click', (e) => {
      if (e.target === els.editModal) closeEditModal();
    });

    // Delete confirm
    els.cancelDelete.addEventListener('click', closeDeleteConfirm);
    els.confirmDelete.addEventListener('click', handleConfirmDelete);
    els.confirmOverlay.addEventListener('click', (e) => {
      if (e.target === els.confirmOverlay) closeDeleteConfirm();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (els.confirmOverlay.classList.contains('active')) {
          closeDeleteConfirm();
        } else if (els.editModal.classList.contains('active')) {
          closeEditModal();
        }
      }
      // Ctrl+K or Cmd+K to focus search
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        els.searchInput.focus();
      }
    });
  }

  // ============================================================
  // FORM HANDLING
  // ============================================================

  function handleFormSubmit(e) {
    e.preventDefault();

    const word = els.wordInput.value.trim();
    const meaning = els.meaningInput.value.trim();
    const type = els.typeInput.value;
    const context = els.contextInput.value.trim();

    // Validation
    if (!word || !meaning) {
      showToast('Kosakata dan arti wajib diisi!', 'error');
      if (!word) els.wordInput.focus();
      else els.meaningInput.focus();
      return;
    }

    // Check duplicate
    if (VocabStorage.wordExists(word)) {
      showToast(`Kata "${word}" sudah pernah dicatat!`, 'info');
      els.wordInput.focus();
      els.wordInput.select();
      return;
    }

    // Save
    VocabStorage.addWord({ word, meaning, type, context })
      .then(() => {
        showToast(`"${word}" berhasil ditambahkan! ✨`, 'success');
      })
      .catch((err) => {
        console.error("Gagal menyimpan kata:", err);
        showToast("Gagal menyimpan ke Firebase.", "error");
      });

    // Clear form
    els.vocabForm.reset();
    els.wordInput.focus();
  }

  // ============================================================
  // SEARCH
  // ============================================================

  function handleSearch() {
    currentSearchQuery = els.searchInput.value.trim();

    // Toggle clear button
    if (currentSearchQuery) {
      els.clearSearch.classList.add('visible');
    } else {
      els.clearSearch.classList.remove('visible');
    }

    renderWords();
  }

  function clearSearch() {
    els.searchInput.value = '';
    currentSearchQuery = '';
    els.clearSearch.classList.remove('visible');
    renderWords();
    els.searchInput.focus();
  }

  // ============================================================
  // RENDERING
  // ============================================================

  function renderWords() {
    const words = currentSearchQuery
      ? VocabStorage.searchWords(currentSearchQuery)
      : VocabStorage.getAllWords();

    const totalWords = VocabStorage.getWordCount();

    // Toggle empty states
    if (totalWords === 0) {
      els.emptyState.classList.remove('hidden');
      els.noResults.classList.add('hidden');
      els.vocabList.innerHTML = '';
      return;
    }

    els.emptyState.classList.add('hidden');

    if (words.length === 0 && currentSearchQuery) {
      els.noResults.classList.remove('hidden');
      els.vocabList.innerHTML = '';
      return;
    }

    els.noResults.classList.add('hidden');

    // Build cards HTML
    const html = words
      .map((word, index) => createCardHtml(word, index))
      .join('');

    els.vocabList.innerHTML = html;

    // Bind card action buttons
    bindCardActions();
  }

  function createCardHtml(word, index) {
    const delay = Math.min(index * 0.05, 0.3);
    const wordDisplay = highlightMatch(word.word, currentSearchQuery);
    const meaningDisplay = highlightMatch(word.meaning, currentSearchQuery);
    const contextDisplay = word.context
      ? highlightMatch(word.context, currentSearchQuery)
      : '';

    return `
      <article class="vocab-card" data-id="${word.id}" style="animation-delay: ${delay}s">
        <div class="vocab-card-header">
          <div class="vocab-card-word">
            <h3>${wordDisplay}</h3>
            <div class="vocab-card-meaning">${meaningDisplay}</div>
          </div>
          <div class="vocab-card-actions">
            <button class="btn-icon btn-edit" data-id="${word.id}" aria-label="Edit ${escapeHtml(word.word)}" title="Edit">
              <svg viewBox="0 0 24 24">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="btn-icon btn-icon-danger btn-delete" data-id="${word.id}" data-word="${escapeHtml(word.word)}" aria-label="Hapus ${escapeHtml(word.word)}" title="Hapus">
              <svg viewBox="0 0 24 24">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="vocab-card-meta">
          <span class="type-badge ${word.type}">${capitalize(word.type)}</span>
          <span class="vocab-card-date">${formatDate(word.createdAt)}</span>
        </div>
        ${
          word.context
            ? `<div class="vocab-card-context">
                <div class="vocab-card-context-label">Contoh</div>
                <p>"${contextDisplay}"</p>
              </div>`
            : ''
        }
      </article>
    `;
  }

  function bindCardActions() {
    // Edit buttons
    document.querySelectorAll('.btn-edit').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        openEditModal(id);
      });
    });

    // Delete buttons
    document.querySelectorAll('.btn-delete').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const word = e.currentTarget.dataset.word;
        openDeleteConfirm(id, word);
      });
    });
  }

  function updateWordCount() {
    const count = VocabStorage.getWordCount();
    els.wordCount.textContent = count;
  }

  // ============================================================
  // EDIT MODAL
  // ============================================================

  function openEditModal(id) {
    const words = VocabStorage.getAllWords();
    const word = words.find((w) => w.id === id);
    if (!word) return;

    els.editId.value = word.id;
    els.editWord.value = word.word;
    els.editMeaning.value = word.meaning;
    els.editType.value = word.type;
    els.editContext.value = word.context || '';

    els.editModal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Focus first field
    setTimeout(() => els.editWord.focus(), 100);
  }

  function closeEditModal() {
    els.editModal.classList.remove('active');
    document.body.style.overflow = '';
    els.editForm.reset();
  }

  function handleEditSubmit(e) {
    e.preventDefault();

    const id = els.editId.value;
    const word = els.editWord.value.trim();
    const meaning = els.editMeaning.value.trim();
    const type = els.editType.value;
    const context = els.editContext.value.trim();

    if (!word || !meaning) {
      showToast('Kosakata dan arti wajib diisi!', 'error');
      return;
    }

    VocabStorage.updateWord(id, { word, meaning, type, context })
      .then(() => {
        showToast(`"${word}" berhasil diperbarui! ✏️`, 'success');
      })
      .catch((err) => {
        console.error("Gagal update kata:", err);
        showToast("Gagal memperbarui data di Firebase.", "error");
      });
    closeEditModal();
  }

  // ============================================================
  // DELETE CONFIRMATION
  // ============================================================

  function openDeleteConfirm(id, word) {
    deleteTargetId = id;
    els.confirmWord.textContent = word;
    els.confirmOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    setTimeout(() => els.cancelDelete.focus(), 100);
  }

  function closeDeleteConfirm() {
    els.confirmOverlay.classList.remove('active');
    document.body.style.overflow = '';
    deleteTargetId = null;
  }

  function handleConfirmDelete() {
    if (!deleteTargetId) return;

    const words = VocabStorage.getAllWords();
    const word = words.find((w) => w.id === deleteTargetId);
    const wordName = word ? word.word : '';

    VocabStorage.deleteWord(deleteTargetId)
      .then(() => {
        showToast(`"${wordName}" berhasil dihapus 🗑️`, 'success');
      })
      .catch((err) => {
        console.error("Gagal menghapus kata:", err);
        showToast("Gagal menghapus data dari Firebase.", "error");
      });
    closeDeleteConfirm();
  }

  // ============================================================
  // TOAST NOTIFICATIONS
  // ============================================================

  function showToast(message, type = 'info') {
    const icons = {
      success: '✅',
      error: '❌',
      info: 'ℹ️',
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span>${escapeHtml(message)}</span>
    `;

    els.toastContainer.appendChild(toast);

    // Auto-remove after 3.5 seconds
    setTimeout(() => {
      toast.classList.add('toast-exit');
      toast.addEventListener('animationend', () => toast.remove());
    }, 3500);
  }

  // ============================================================
  // HELPERS
  // ============================================================

  function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // ============================================================
  // BOOT
  // ============================================================

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
