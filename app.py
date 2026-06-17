import os
import re
import ssl
import time
import logging
import requests
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request
import urllib3

# Disable insecure request warnings if we have to bypass SSL verification
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

app = Flask(__name__)

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for parsed release notes
feed_cache = {
    "data": None,
    "timestamp": 0
}
CACHE_EXPIRY_SECONDS = 600  # 10 minutes

def clean_html_to_text(html_content):
    """
    Convert HTML content from the release notes to plain text for tweets.
    Removes HTML tags and cleans up whitespace.
    """
    # Replace links with text (href) if we want, or just strip tags.
    # For a tweet, stripping all HTML tags is cleanest.
    # Replace <p>, <li>, <br> with newlines or spaces to keep formatting readable.
    text = html_content
    text = re.sub(r'</p>', '\n', text)
    text = re.sub(r'</li>', '\n', text)
    text = re.sub(r'<br\s*/?>', '\n', text)
    # Strip all other HTML tags
    text = re.compile(r'<[^>]+>').sub('', text)
    # Replace multiple spaces/newlines
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n\s*\n+', '\n\n', text)
    return text.strip()

def parse_release_content(content_html, date_str, entry_id):
    """
    Split the day's release content into individual update items by h3 header.
    """
    pattern = re.compile(r'<h3[^>]*>(.*?)</h3>(.*?)(?=(?:<h3[^>]*>|$))', re.DOTALL | re.IGNORECASE)
    matches = pattern.findall(content_html)
    
    updates = []
    for index, (header, body) in enumerate(matches):
        header = header.strip()
        body = body.strip()
        update_id = f"{entry_id}_{index}"
        
        # Clean text representation for tweeting
        plain_text = clean_html_to_text(body)
        
        updates.append({
            "id": update_id,
            "date": date_str,
            "type": header,
            "content_html": body,
            "content_text": plain_text
        })
        
    if not updates:
        # Fallback if no <h3> tags are found
        plain_text = clean_html_to_text(content_html)
        updates.append({
            "id": f"{entry_id}_0",
            "date": date_str,
            "type": "Update",
            "content_html": content_html.strip(),
            "content_text": plain_text
        })
        
    return updates

def fetch_and_parse_feed(force_refresh=False):
    """
    Fetch the XML feed and parse it into structured JSON-serializable dicts.
    Uses in-memory cache if not expired and not forced.
    """
    now = time.time()
    if not force_refresh and feed_cache["data"] is not None and (now - feed_cache["timestamp"]) < CACHE_EXPIRY_SECONDS:
        logger.info("Returning cached release notes data.")
        return feed_cache["data"], "cache"
    
    logger.info(f"Fetching fresh feed from {FEED_URL}...")
    try:
        # Add a common User-Agent header to avoid blocking
        headers = {
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        # Fetch the content, bypass SSL verification if needed (due to local env issues)
        response = requests.get(FEED_URL, headers=headers, verify=False, timeout=15)
        response.raise_for_status()
        
        xml_data = response.content
        root = ET.fromstring(xml_data)
        
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        entries = root.findall('atom:entry', ns)
        
        all_updates = []
        for entry in entries:
            title = entry.find('atom:title', ns).text  # e.g., "June 16, 2026"
            updated = entry.find('atom:updated', ns).text  # ISO timestamp
            entry_id = entry.find('atom:id', ns).text
            content_elem = entry.find('atom:content', ns)
            content_html = content_elem.text if content_elem is not None else ""
            
            # Extract the raw anchor (e.g. "June_16_2026" from "tag:google.com,2016:bigquery-release-notes#June_16_2026")
            anchor = ""
            if "#" in entry_id:
                anchor = entry_id.split("#")[-1]
            else:
                # Fallback, format from date title
                anchor = title.replace(" ", "_").replace(",", "")
                
            web_url = f"https://cloud.google.com/bigquery/docs/release-notes#{anchor}"
            
            # Parse individual updates within this entry
            parsed_updates = parse_release_content(content_html, title, entry_id)
            for u in parsed_updates:
                u["web_url"] = web_url
                all_updates.append(u)
                
        # Update cache
        feed_cache["data"] = all_updates
        feed_cache["timestamp"] = now
        logger.info(f"Successfully fetched and parsed {len(all_updates)} updates.")
        return all_updates, "network"
        
    except Exception as e:
        logger.error(f"Error fetching/parsing feed: {str(e)}")
        # If we have cache, return it even if expired rather than failing completely
        if feed_cache["data"] is not None:
            logger.warning("Returning expired cache due to fetch error.")
            return feed_cache["data"], "expired_cache_fallback"
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, source = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "source": source,
            "timestamp": feed_cache["timestamp"],
            "count": len(data),
            "releases": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Use environment variables for host/port, default to localhost:5001 to avoid default mac port conflicts (5000 is used by AirPlay)
    port = int(os.environ.get('PORT', 5001))
    app.run(host='0.0.0.0', port=port, debug=True)
