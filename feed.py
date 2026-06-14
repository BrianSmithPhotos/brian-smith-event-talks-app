import requests
import feedparser
from bs4 import BeautifulSoup
import hashlib

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_entry_updates(date_str, entry_link, html_content):
    """
    Parses a single feed entry's HTML content, splitting it into separate
    updates based on <h3> headers, and returns structured updates.
    """
    soup = BeautifulSoup(html_content, 'html.parser')
    updates = []
    
    current_type = "Update"
    current_elements = []
    
    # Helper to finalize and build the update dictionary
    def build_update(type_name, elements):
        html_str = "".join(str(el) for el in elements)
        # Normalize whitespace in plain text
        raw_text = BeautifulSoup(html_str, 'html.parser').get_text(separator=' ')
        clean_text = " ".join(raw_text.split())
        
        # Generate a stable unique ID based on date, type, and content
        content_hash = hashlib.md5(f"{date_str}_{type_name}_{html_str}".encode('utf-8')).hexdigest()
        
        return {
            'id': content_hash,
            'date': date_str,
            'link': entry_link,
            'type': type_name,
            'html': html_str,
            'text': clean_text
        }

    for child in soup.children:
        if child.name is None:
            continue
            
        if child.name == 'h3':
            if current_elements:
                updates.append(build_update(current_type, current_elements))
                current_elements = []
            current_type = child.get_text().strip()
        else:
            current_elements.append(child)
            
    if current_elements or current_type:
        updates.append(build_update(current_type, current_elements))
        
    return updates

def fetch_release_notes():
    """
    Fetches the BigQuery Release Notes feed and returns a list of segmented updates.
    """
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        feed = feedparser.parse(response.content)
        
        all_updates = []
        for entry in feed.entries:
            date_str = entry.get('title', 'Unknown Date')
            entry_link = entry.get('link', 'https://cloud.google.com/bigquery/docs/release-notes')
            
            # Extract HTML content
            html_content = ""
            if 'content' in entry and entry.content:
                html_content = entry.content[0].get('value', '')
            if not html_content:
                html_content = entry.get('summary', '')
                
            entry_updates = parse_entry_updates(date_str, entry_link, html_content)
            all_updates.extend(entry_updates)
            
        return all_updates, None
    except Exception as e:
        return [], str(e)
