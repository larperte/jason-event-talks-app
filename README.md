# BigQuery Release Monitor

A beautiful, modern web application built using Python Flask and vanilla HTML, CSS, and JavaScript. It monitors, parses, and formats Google BigQuery Release Notes, with a built-in Twitter/X Post Composer to easily share key updates.

## Features

- **Live XML Fetching & Parsing:** Fetches directly from the official GCP feed and splits daily logs into individual updates (Features, Announcements, Deprecations, Issues, Changes).
- **In-Memory Caching:** Caches the release notes backend-side for 10 minutes to minimize external calls and speed up loads.
- **Glassmorphic UI Design:** High-end dark theme design with glowing elements, smooth gradients, subtle slide animations, and custom colors per category badge.
- **Interactive Search & Category Filters:** Instantly search keywords or filter notes by category (Features, Announcements, Issues, Deprecations, changes) in real-time.
- **Dynamic Stats Board:** Shows live counts of updates by categories based on current search/filter states.
- **Custom Twitter/X Post Composer:** 
  - Generates pre-formatted tweet drafts containing custom emojis, title types, dates, and GCP docs anchors.
  - Live interactive character progress ring showing status toward Twitter's 280-character limit.
  - One-click copy to clipboard with active visual success states.
  - One-click sharing via official X/Twitter web sharing intents.

## Technology Stack

- **Backend:** Python, Flask, requests
- **Frontend:** Vanilla HTML5, Vanilla CSS3 (custom grid, layout flex, transitions), Vanilla JavaScript (ES6+, Fetch API)

## Installation & Setup

1. **Verify Python is installed:**
   Ensure you have Python 3 installed. You can check with:
   ```bash
   python3 --version
   ```

2. **Install dependencies:**
   Install Flask and requests (recommended to run in a virtual environment or with user permissions):
   ```bash
   pip3 install flask requests
   ```

3. **Run the Application:**
   Start the local development server:
   ```bash
   python3 app.py
   ```
   By default, the server runs on port **5001** to prevent conflicts with default macOS system ports (like AirPlay on port 5000):
   - Open your browser to: [http://localhost:5001](http://localhost:5001)

4. **Features Highlights:**
   - Click the **Refresh** button next to the header to bypass the cache and force a new backend fetch.
   - Click **Tweet This** on any update card to edit, preview, and post/copy your formatted tweet.
