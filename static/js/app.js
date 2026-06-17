// State Variables
let releases = [];
let filteredReleases = [];
let activeFilter = 'all';
let searchQuery = '';
let selectedRelease = null;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const filterChips = document.querySelectorAll('.chip');
const releasesGrid = document.getElementById('releases-grid');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statAnnouncements = document.getElementById('stat-announcements');
const statIssues = document.getElementById('stat-issues');
const lastUpdatedTime = document.getElementById('last-updated-time');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalCloseBackdrop = document.getElementById('modal-close-backdrop');
const previewTypeBadge = document.getElementById('preview-type-badge');
const previewDate = document.getElementById('preview-date');
const previewBodyText = document.getElementById('preview-body-text');
const tweetTextarea = document.getElementById('tweet-textarea');
const charUsed = document.getElementById('char-used');
const charLimit = document.getElementById('char-limit');
const charProgressRing = document.getElementById('char-progress-ring');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const copyBtnText = document.getElementById('copy-btn-text');
const sendTweetBtn = document.getElementById('send-tweet-btn');
const tagChips = document.querySelectorAll('.tag-chip');

// Toast Notification Element
const toastNotification = document.getElementById('toast-notification');
const toastMessage = document.getElementById('toast-message');

// SVG Icons Constants
const ICONS = {
    calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
    externalLink: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="icon"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
    twitter: `<svg viewBox="0 0 24 24" fill="currentColor" class="icon"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" class="btn-icon"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
    copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon"><path d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" /></svg>`
};

// Emoji Mapping for categories
const EMOJI_MAP = {
    'feature': '🚀',
    'announcement': '📢',
    'change': '🔄',
    'deprecation': '⚠️',
    'deprecated': '⚠️',
    'issue': '🐛',
    'resolved': '✅'
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    loadReleases();
});

// Event Listeners Setup
function setupEventListeners() {
    // Refresh buttons
    refreshBtn.addEventListener('click', () => loadReleases(true));
    retryBtn.addEventListener('click', () => loadReleases(true));
    
    // Search
    searchInput.addEventListener('input', handleSearch);
    clearSearchBtn.addEventListener('click', clearSearch);
    
    // Filters
    filterChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            activeFilter = chip.dataset.filter;
            filterAndRender();
        });
    });
    
    // Reset Empty state
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        filterChips.forEach(chip => {
            if (chip.dataset.filter === 'all') chip.classList.add('active');
            else chip.classList.remove('active');
        });
        activeFilter = 'all';
        filterAndRender();
    });

    // Modal close events
    modalCloseBtn.addEventListener('click', closeComposer);
    modalCloseBackdrop.addEventListener('click', closeComposer);
    
    // Textarea input
    tweetTextarea.addEventListener('input', updateCharCount);
    
    // Append tags
    tagChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const tag = chip.dataset.tag;
            const currentVal = tweetTextarea.value;
            // Append with space if needed
            if (currentVal.trim().endsWith(tag)) return; // Already ends with it
            
            tweetTextarea.value = currentVal.trim() + ' ' + tag;
            updateCharCount();
        });
    });
    
    // Copy Tweet
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    
    // Share Tweet
    sendTweetBtn.addEventListener('click', shareOnTwitter);
}

// Fetch Release Notes
async function loadReleases(forceRefresh = false) {
    // Toggle spinner state
    refreshBtn.classList.add('loading-spinner-active');
    refreshBtn.disabled = true;
    
    if (releases.length === 0) {
        showState('loading');
    }
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.status === 'success') {
            releases = data.releases;
            updateStats(releases);
            updateLastFetchedTime(data.timestamp);
            filterAndRender();
        } else {
            throw new Error(data.message || 'Failed to fetch release notes.');
        }
    } catch (err) {
        console.error('Error fetching release notes:', err);
        errorMessage.textContent = err.message || 'An error occurred while connecting to the server.';
        showState('error');
    } finally {
        refreshBtn.classList.remove('loading-spinner-active');
        refreshBtn.disabled = false;
    }
}

// Search handler
function handleSearch(e) {
    searchQuery = e.target.value.toLowerCase().trim();
    if (searchQuery.length > 0) {
        clearSearchBtn.style.display = 'block';
    } else {
        clearSearchBtn.style.display = 'none';
    }
    filterAndRender();
}

function clearSearch() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    filterAndRender();
    searchInput.focus();
}

// Calculate and Update Stats counters
function updateStats(items) {
    const total = items.length;
    const features = items.filter(i => i.type.toLowerCase() === 'feature').length;
    const announcements = items.filter(i => i.type.toLowerCase() === 'announcement').length;
    const issues = items.filter(i => {
        const type = i.type.toLowerCase();
        return type === 'issue' || type === 'change' || type === 'deprecated' || type === 'deprecation' || type === 'resolved';
    }).length;
    
    statTotal.textContent = total;
    statFeatures.textContent = features;
    statAnnouncements.textContent = announcements;
    statIssues.textContent = issues;
}

// Update Last Fetched Timestamp format
function updateLastFetchedTime(timestamp) {
    const date = new Date(timestamp * 1000);
    // Format to clean time string
    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    lastUpdatedTime.textContent = timeStr;
}

// Filter and Render updates list
function filterAndRender() {
    filteredReleases = releases.filter(item => {
        // 1. Category Filter
        const typeLower = item.type.toLowerCase();
        let matchesCategory = false;
        
        if (activeFilter === 'all') {
            matchesCategory = true;
        } else if (activeFilter === 'feature') {
            matchesCategory = typeLower === 'feature';
        } else if (activeFilter === 'announcement') {
            matchesCategory = typeLower === 'announcement';
        } else if (activeFilter === 'change') {
            matchesCategory = typeLower === 'change';
        } else if (activeFilter === 'issue') {
            matchesCategory = typeLower === 'issue' || typeLower === 'resolved';
        } else if (activeFilter === 'deprecated') {
            matchesCategory = typeLower === 'deprecated' || typeLower === 'deprecation';
        }
        
        // 2. Search Query Filter
        let matchesSearch = true;
        if (searchQuery.length > 0) {
            const dateStr = item.date.toLowerCase();
            const textStr = item.content_text.toLowerCase();
            const rawType = item.type.toLowerCase();
            
            matchesSearch = dateStr.includes(searchQuery) || 
                            textStr.includes(searchQuery) || 
                            rawType.includes(searchQuery);
        }
        
        return matchesCategory && matchesSearch;
    });
    
    renderReleases(filteredReleases);
}

// Render release cards in grid
function renderReleases(items) {
    if (items.length === 0) {
        showState('empty');
        return;
    }
    
    showState('grid');
    releasesGrid.innerHTML = '';
    
    items.forEach(item => {
        const card = document.createElement('div');
        const categoryClass = getCategoryClassName(item.type);
        card.className = `release-card ${categoryClass}`;
        
        // Render card inner HTML
        card.innerHTML = `
            <div class="card-header">
                <span class="badge">${escapeHtml(item.type)}</span>
                <span class="card-date">
                    ${ICONS.calendar}
                    <span>${escapeHtml(item.date)}</span>
                </span>
            </div>
            <div class="card-body">
                ${item.content_html}
            </div>
            <div class="card-actions">
                <a href="${item.web_url}" target="_blank" rel="noopener noreferrer" class="card-source-link">
                    <span>Docs Link</span>
                    ${ICONS.externalLink}
                </a>
                <button class="btn btn-card-tweet" onclick="triggerTweetComposer('${item.id}')">
                    ${ICONS.twitter}
                    <span>Tweet This</span>
                </button>
            </div>
        `;
        
        releasesGrid.appendChild(card);
    });
}

// Helper to determine CSS class from category type
function getCategoryClassName(type) {
    const t = type.toLowerCase();
    if (t === 'feature') return 'category-feature';
    if (t === 'announcement') return 'category-announcement';
    if (t === 'issue') return 'category-issue';
    if (t === 'change') return 'category-change';
    if (t === 'deprecated' || t === 'deprecation') return 'category-deprecated';
    return '';
}

// Utility to switch views
function showState(state) {
    loadingState.style.display = state === 'loading' ? 'flex' : 'none';
    errorState.style.display = state === 'error' ? 'flex' : 'none';
    emptyState.style.display = state === 'empty' ? 'flex' : 'none';
    releasesGrid.style.display = state === 'grid' ? 'grid' : 'none';
}

// Escaping function to prevent XSS in fields we interpolate
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// Trigger Tweet Composer
window.triggerTweetComposer = function(id) {
    const release = releases.find(r => r.id === id);
    if (!release) return;
    
    selectedRelease = release;
    
    // Set UI preview details
    previewTypeBadge.textContent = release.type;
    // Remove class and set correct color class
    previewTypeBadge.className = 'badge';
    // Add badge theme
    const categoryClass = getCategoryClassName(release.type);
    if (categoryClass) {
        previewTypeBadge.parentElement.className = `preview-header ${categoryClass}`;
    }
    
    previewDate.textContent = release.date;
    previewBodyText.textContent = release.content_text;
    
    // Compose Default Tweet Draft
    const emoji = EMOJI_MAP[release.type.toLowerCase()] || '📝';
    const prefix = `${emoji} BigQuery ${release.type} (${release.date}):\n\n`;
    
    // Let's compute details link
    const detailsLink = `\n\nDetails: ${release.web_url}`;
    
    // Character limit check
    // Twitter/X standard limit: 280 chars
    // Calculate remaining character count for text body
    const totalFixedLength = prefix.length + detailsLink.length;
    const maxBodyLength = 280 - totalFixedLength - 15; // 15 chars buffer for potential edits
    
    let textBody = release.content_text;
    if (textBody.length > maxBodyLength) {
        textBody = textBody.substring(0, maxBodyLength - 3) + '...';
    }
    
    const draftText = `${prefix}${textBody}${detailsLink}`;
    tweetTextarea.value = draftText;
    
    // Reset Copy Button
    copyBtnText.textContent = "Copy Post";
    copyTweetBtn.innerHTML = `${ICONS.copy} <span>Copy Post</span>`;
    copyTweetBtn.className = "btn btn-secondary";
    
    // Open Modal
    tweetModal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock background scroll
    
    updateCharCount();
    tweetTextarea.focus();
};

// Close Composer Modal
function closeComposer() {
    tweetModal.style.display = 'none';
    document.body.style.overflow = ''; // Release scroll
    selectedRelease = null;
}

// Update Character Indicator & circular progress SVG
function updateCharCount() {
    const text = tweetTextarea.value;
    const len = text.length;
    charUsed.textContent = len;
    
    const limit = 280;
    
    // Color states based on length
    const indicator = document.querySelector('.char-count-indicator');
    if (len > limit) {
        indicator.classList.remove('warning');
        indicator.classList.add('danger');
    } else if (len > limit - 20) {
        indicator.classList.remove('danger');
        indicator.classList.add('warning');
    } else {
        indicator.classList.remove('warning', 'danger');
    }
    
    // Draw progress circle ring
    // Circumference = 2 * PI * r = 2 * 3.14159 * 9 = 56.54
    const circumference = 56.54;
    const percentage = Math.min(len / limit, 1);
    const strokeOffset = circumference - (percentage * circumference);
    charProgressRing.style.strokeDashoffset = strokeOffset;
    
    // Disable share button if empty or too long
    sendTweetBtn.disabled = len === 0 || len > limit;
}

// Copy Tweet content to clipboard
async function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    try {
        await navigator.clipboard.writeText(text);
        
        // Show Visual Feedback
        copyBtnText.textContent = "Copied!";
        copyTweetBtn.innerHTML = `${ICONS.check} <span>Copied!</span>`;
        copyTweetBtn.className = "btn btn-secondary success-btn"; // custom styling
        
        showToast("Copied post draft to clipboard!");
        
        // Revert feedback after 2.5 seconds
        setTimeout(() => {
            if (tweetModal.style.display === 'flex') {
                copyBtnText.textContent = "Copy Post";
                copyTweetBtn.innerHTML = `${ICONS.copy} <span>Copy Post</span>`;
                copyTweetBtn.className = "btn btn-secondary";
            }
        }, 2500);
    } catch (err) {
        console.error('Failed to copy text:', err);
        showToast("Failed to copy. Please manually copy the text.");
    }
}

// Open native Web Share or Twitter intent
function shareOnTwitter() {
    const text = tweetTextarea.value;
    const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
}

// Toast Popup Notification
function showToast(message) {
    toastMessage.textContent = message;
    toastNotification.style.display = 'block';
    
    // Force browser reflow to trigger CSS entry transition
    toastNotification.offsetHeight;
    toastNotification.classList.add('show');
    
    // Hide toast
    setTimeout(() => {
        toastNotification.classList.remove('show');
        setTimeout(() => {
            toastNotification.style.display = 'none';
        }, 300);
    }, 3000);
}
