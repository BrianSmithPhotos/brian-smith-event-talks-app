// ==========================================================================
// Application State
// ==========================================================================
const state = {
  notes: [],
  selectedNote: null,
  filters: {
    type: 'all',
    search: ''
  },
  credentials: {
    handle: '',
    password: ''
  },
  isEnvConfigured: false
};

// ==========================================================================
// DOM Elements
// ==========================================================================
const DOM = {
  // Navigation & Header
  btnRefresh: document.getElementById('btn-refresh'),
  btnSettings: document.getElementById('btn-settings'),
  refreshIcon: document.querySelector('#btn-refresh i'),
  
  // States
  loadingState: document.getElementById('loading-state'),
  errorState: document.getElementById('error-state'),
  errorMessage: document.getElementById('error-message'),
  btnRetry: document.getElementById('btn-retry'),
  emptyState: document.getElementById('empty-state'),
  notesTimeline: document.getElementById('notes-timeline'),
  
  // Sidebar
  searchInput: document.getElementById('search-input'),
  filterTags: document.querySelectorAll('.filter-tag'),
  blueskyConfigStatus: document.getElementById('bluesky-config-status'),
  
  // Settings Dialog
  settingsDialog: document.getElementById('settings-dialog'),
  settingsForm: document.getElementById('settings-form'),
  settingsHandle: document.getElementById('settings-handle'),
  settingsPassword: document.getElementById('settings-password'),
  btnTogglePassword: document.getElementById('btn-toggle-password'),
  btnClearSettings: document.getElementById('btn-clear-settings'),
  
  // Post Dialog
  postDialog: document.getElementById('post-dialog'),
  postText: document.getElementById('post-text'),
  charCount: document.getElementById('char-count'),
  charWarning: document.getElementById('char-warning'),
  previewHandle: document.getElementById('preview-user-handle'),
  btnSendPost: document.getElementById('btn-send-post'),
  
  // Post Status Container & Children
  postFormContainer: document.getElementById('post-form-container'),
  postStatusContainer: document.getElementById('post-status-container'),
  postLoader: document.getElementById('post-loader'),
  postSuccess: document.getElementById('post-success'),
  postError: document.getElementById('post-error'),
  postErrorDesc: document.getElementById('post-error-desc'),
  btnPostRetry: document.getElementById('btn-post-retry'),
  blueskyPostLink: document.getElementById('bluesky-post-link')
};

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initCredentials();
  initDialogs();
  loadReleaseNotes(false);
  
  // Event listeners
  DOM.btnRefresh.addEventListener('click', () => loadReleaseNotes(true));
  DOM.btnSettings.addEventListener('click', openSettingsDialog);
  DOM.btnRetry.addEventListener('click', () => loadReleaseNotes(true));
  DOM.searchInput.addEventListener('input', handleSearch);
  
  // Filters
  DOM.filterTags.forEach(tag => {
    tag.addEventListener('click', (e) => {
      DOM.filterTags.forEach(t => t.classList.remove('active'));
      const button = e.currentTarget;
      button.classList.add('active');
      state.filters.type = button.dataset.type;
      renderNotes();
    });
  });
  
  // Settings actions
  DOM.settingsForm.addEventListener('submit', saveSettings);
  DOM.btnClearSettings.addEventListener('click', clearSettings);
  DOM.btnTogglePassword.addEventListener('click', togglePasswordVisibility);
  
  // Posting actions
  DOM.postText.addEventListener('input', handlePostTextInput);
  DOM.btnSendPost.addEventListener('click', submitPostToBlueSky);
  DOM.btnPostRetry.addEventListener('click', submitPostToBlueSky);
});

// ==========================================================================
// Credentials Management
// ==========================================================================
function initCredentials() {
  state.isEnvConfigured = document.body.dataset.envConfigured === 'true';
  
  // Load from local storage
  state.credentials.handle = localStorage.getItem('bluesky_handle') || '';
  state.credentials.password = localStorage.getItem('bluesky_password') || '';
  
  // Pre-fill form
  DOM.settingsHandle.value = state.credentials.handle;
  DOM.settingsPassword.value = state.credentials.password;
  
  updateConfigStatus();
}

function updateConfigStatus() {
  if (state.isEnvConfigured) {
    DOM.blueskyConfigStatus.textContent = 'Configured (Server Env)';
    DOM.blueskyConfigStatus.className = 'status-value connected';
    DOM.previewHandle.textContent = '@system.env';
  } else if (state.credentials.handle && state.credentials.password) {
    DOM.blueskyConfigStatus.textContent = 'Configured (Local)';
    DOM.blueskyConfigStatus.className = 'status-value connected';
    DOM.previewHandle.textContent = `@${state.credentials.handle}`;
  } else {
    DOM.blueskyConfigStatus.textContent = 'Not Configured';
    DOM.blueskyConfigStatus.className = 'status-value not-connected';
    DOM.previewHandle.textContent = '@anonymous';
  }
}

function saveSettings(e) {
  e.preventDefault();
  
  const handle = DOM.settingsHandle.value.trim();
  const password = DOM.settingsPassword.value.trim();
  
  if (!handle || !password) return;
  
  state.credentials.handle = handle;
  state.credentials.password = password;
  
  localStorage.setItem('bluesky_handle', handle);
  localStorage.setItem('bluesky_password', password);
  
  updateConfigStatus();
  DOM.settingsDialog.close();
}

function clearSettings() {
  state.credentials.handle = '';
  state.credentials.password = '';
  
  localStorage.removeItem('bluesky_handle');
  localStorage.removeItem('bluesky_password');
  
  DOM.settingsHandle.value = '';
  DOM.settingsPassword.value = '';
  
  updateConfigStatus();
  DOM.settingsDialog.close();
}

function togglePasswordVisibility() {
  const isPassword = DOM.settingsPassword.type === 'password';
  DOM.settingsPassword.type = isPassword ? 'text' : 'password';
  DOM.btnTogglePassword.querySelector('i').className = isPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
}

// ==========================================================================
// Dialog Management (Native Dialog with Safari Fallback)
// ==========================================================================
function initDialogs() {
  const dialogs = [DOM.settingsDialog, DOM.postDialog];
  
  dialogs.forEach(dialog => {
    // Fallback light-dismiss for browsers lacking closedby support (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        
        const rect = dialog.getBoundingClientRect();
        const isDialogContent = (
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width
        );
        
        if (!isDialogContent) {
          dialog.close();
        }
      });
    }
  });
}

function openSettingsDialog() {
  DOM.settingsDialog.showModal();
}

// ==========================================================================
// API - Load & Parse Release Notes
// ==========================================================================
async function loadReleaseNotes(force = false) {
  // Show loading state
  showElement(DOM.loadingState);
  hideElement(DOM.errorState);
  hideElement(DOM.emptyState);
  hideElement(DOM.notesTimeline);
  
  if (force) {
    DOM.refreshIcon.classList.add('spinning');
    DOM.btnRefresh.disabled = true;
  }
  
  try {
    const url = `/api/notes${force ? '?refresh=true' : ''}`;
    const response = await fetch(url);
    const result = await response.json();
    
    if (result.success) {
      state.notes = result.notes;
      renderNotes();
    } else {
      showError(result.error || 'Failed to fetch release notes.');
    }
  } catch (err) {
    showError('Network error occurred while fetching updates. Please check your connection.');
  } finally {
    if (force) {
      DOM.refreshIcon.classList.remove('spinning');
      DOM.btnRefresh.disabled = false;
    }
    hideElement(DOM.loadingState);
  }
}

function showError(msg) {
  DOM.errorMessage.textContent = msg;
  showElement(DOM.errorState);
  hideElement(DOM.notesTimeline);
}

// ==========================================================================
// Render Timeline & Filtering
// ==========================================================================
function handleSearch(e) {
  state.filters.search = e.target.value.toLowerCase();
  renderNotes();
}

function getFilteredNotes() {
  return state.notes.filter(note => {
    // 1. Filter by type
    if (state.filters.type !== 'all') {
      const typeLower = note.type.toLowerCase();
      if (state.filters.type === 'other') {
        const knownTypes = ['feature', 'changed', 'deprecated', 'fixed', 'security'];
        if (knownTypes.includes(typeLower)) return false;
      } else if (typeLower !== state.filters.type) {
        return false;
      }
    }
    
    // 2. Filter by search query
    if (state.filters.search) {
      const textMatch = note.text.toLowerCase().includes(state.filters.search);
      const titleMatch = note.type.toLowerCase().includes(state.filters.search);
      const dateMatch = note.date.toLowerCase().includes(state.filters.search);
      return textMatch || titleMatch || dateMatch;
    }
    
    return true;
  });
}

function renderNotes() {
  const filtered = getFilteredNotes();
  
  // Clear existing timeline
  DOM.notesTimeline.innerHTML = '';
  
  if (filtered.length === 0) {
    showElement(DOM.emptyState);
    hideElement(DOM.notesTimeline);
    return;
  }
  
  hideElement(DOM.emptyState);
  showElement(DOM.notesTimeline);
  
  // Group by date
  const groups = {};
  filtered.forEach(note => {
    if (!groups[note.date]) {
      groups[note.date] = [];
    }
    groups[note.date].push(note);
  });
  
  // Render groups
  Object.keys(groups).forEach(date => {
    const dayGroup = document.createElement('div');
    dayGroup.className = 'day-group';
    
    const dayNode = document.createElement('div');
    dayNode.className = 'day-node';
    
    const dayTitle = document.createElement('h3');
    dayTitle.className = 'day-title';
    dayTitle.innerHTML = `<i class="fa-regular fa-calendar-days"></i> ${date}`;
    
    const updatesContainer = document.createElement('div');
    updatesContainer.className = 'day-updates-container';
    
    groups[date].forEach(note => {
      const card = createUpdateCard(note);
      updatesContainer.appendChild(card);
    });
    
    dayGroup.appendChild(dayNode);
    dayGroup.appendChild(dayTitle);
    dayGroup.appendChild(updatesContainer);
    
    DOM.notesTimeline.appendChild(dayGroup);
  });
}

function createUpdateCard(note) {
  const card = document.createElement('div');
  card.className = `update-card ${note.type.toLowerCase()}`;
  card.dataset.id = note.id;
  
  // Card Header
  const header = document.createElement('div');
  header.className = 'update-card-header';
  
  const meta = document.createElement('div');
  meta.className = 'update-card-meta';
  
  const selectBox = document.createElement('div');
  selectBox.className = 'card-select-checkbox';
  selectBox.innerHTML = '<i class="fa-solid fa-check"></i>';
  
  const badge = document.createElement('span');
  badge.className = `update-type-badge ${note.type.toLowerCase()}`;
  badge.textContent = note.type;
  
  meta.appendChild(selectBox);
  meta.appendChild(badge);
  
  const actions = document.createElement('div');
  actions.className = 'update-card-actions';
  
  const shareBtn = document.createElement('button');
  shareBtn.className = 'btn btn-primary btn-share-card';
  shareBtn.innerHTML = '<i class="fa-brands fa-bluesky"></i> Share';
  shareBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Stop card selection toggling when clicking share
    openPostDialog(note);
  });
  
  actions.appendChild(shareBtn);
  header.appendChild(meta);
  header.appendChild(actions);
  
  // Card Body
  const body = document.createElement('div');
  body.className = 'update-card-body';
  body.innerHTML = note.html;
  
  card.appendChild(header);
  card.appendChild(body);
  
  // Click handler to select card
  card.addEventListener('click', () => {
    // Unselect previous
    document.querySelectorAll('.update-card').forEach(c => {
      if (c !== card) c.classList.remove('selected');
    });
    
    card.classList.toggle('selected');
    if (card.classList.contains('selected')) {
      state.selectedNote = note;
    } else {
      state.selectedNote = null;
    }
  });
  
  return card;
}

// ==========================================================================
// BlueSky Share Posting
// ==========================================================================
function openPostDialog(note) {
  state.selectedNote = note;
  
  // Format default post text
  const header = `BigQuery Update [${note.date}] - ${note.type}:\n`;
  const footer = `\n\nSource: ${note.link}`;
  
  // BlueSky limits posts to 300 characters
  const maxBodyLen = 300 - header.length - footer.length;
  let body = note.text;
  
  if (body.length > maxBodyLen) {
    body = body.slice(0, maxBodyLen - 3) + '...';
  }
  
  const defaultText = `${header}${body}${footer}`;
  
  DOM.postText.value = defaultText;
  
  // Update char counter
  updateCharCounter();
  
  // Show compose screen, hide loading/success
  showElement(DOM.postFormContainer);
  hideElement(DOM.postStatusContainer);
  hideElement(DOM.postLoader);
  hideElement(DOM.postSuccess);
  hideElement(DOM.postError);
  
  // Open dialog
  DOM.postDialog.showModal();
}

function handlePostTextInput() {
  updateCharCounter();
}

function updateCharCounter() {
  const len = DOM.postText.value.length;
  DOM.charCount.textContent = len;
  
  if (len > 300) {
    DOM.charCount.parentElement.classList.add('limit-exceeded');
    DOM.charWarning.classList.remove('hidden');
    DOM.btnSendPost.disabled = true;
  } else {
    DOM.charCount.parentElement.classList.remove('limit-exceeded');
    DOM.charWarning.classList.add('hidden');
    DOM.btnSendPost.disabled = false;
  }
}

async function submitPostToBlueSky() {
  const text = DOM.postText.value.trim();
  
  if (!text) return;
  if (text.length > 300) {
    alert("Post text exceeds the 300 character limit.");
    return;
  }
  
  // Show posting screen
  hideElement(DOM.postFormContainer);
  showElement(DOM.postStatusContainer);
  showElement(DOM.postLoader);
  hideElement(DOM.postSuccess);
  hideElement(DOM.postError);
  
  const payload = { text };
  
  // Include credentials if configured locally
  if (!state.isEnvConfigured) {
    if (!state.credentials.handle || !state.credentials.password) {
      // Prompt settings
      hideElement(DOM.postStatusContainer);
      showElement(DOM.postFormContainer);
      DOM.postDialog.close();
      openSettingsDialog();
      alert("Please configure your BlueSky Credentials first.");
      return;
    }
    payload.handle = state.credentials.handle;
    payload.app_password = state.credentials.password;
  }
  
  try {
    const response = await fetch('/api/post-bluesky', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const result = await response.json();
    
    hideElement(DOM.postLoader);
    
    if (result.success) {
      // Build public link to post
      const userHandle = state.isEnvConfigured ? null : state.credentials.handle;
      const bskyLink = getPublicBskyLink(result.uri, userHandle);
      
      DOM.blueskyPostLink.href = bskyLink;
      showElement(DOM.postSuccess);
    } else {
      DOM.postErrorDesc.textContent = result.error || 'Failed to submit post to BlueSky.';
      showElement(DOM.postError);
    }
  } catch (err) {
    hideElement(DOM.postLoader);
    DOM.postErrorDesc.textContent = 'A network error occurred. Please try again.';
    showElement(DOM.postError);
  }
}

function getPublicBskyLink(atUri, userHandle) {
  // atUri is like: at://did:plc:12345/app.bsky.feed.post/67890
  if (!atUri) return '#';
  const parts = atUri.replace('at://', '').split('/');
  if (parts.length >= 3) {
    const did = parts[0];
    const postId = parts[2];
    // Use handle if available, otherwise fallback to DID
    const profile = userHandle || did;
    return `https://bsky.app/profile/${profile}/post/${postId}`;
  }
  return 'https://bsky.app';
}

// ==========================================================================
// CSS Utility Helpers
// ==========================================================================
function hideElement(el) {
  if (el) el.classList.add('hidden');
}

function showElement(el) {
  if (el) el.classList.remove('hidden');
}
