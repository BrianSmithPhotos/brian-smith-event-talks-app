import re
import os
from atproto import Client, client_utils

def post_to_bluesky(text, handle=None, app_password=None):
    """
    Posts text to BlueSky. If handle and password are not provided,
    it attempts to load them from environment variables.
    """
    # Fallback to environment variables if not provided
    username = handle or os.getenv('BLUESKY_HANDLE')
    password = app_password or os.getenv('BLUESKY_APP_PASSWORD')
    
    if not username or not password:
        raise ValueError("BlueSky handle and App Password must be provided in settings or environment variables.")
        
    client = Client()
    client.login(username, password)
    
    # Simple regex to capture URLs
    url_pattern = re.compile(r'(https?://[^\s()<>]+(?:[\w\d]+|/))')
    parts = url_pattern.split(text)
    
    builder = client_utils.TextBuilder()
    for part in parts:
        if not part:
            continue
        if url_pattern.match(part):
            builder.link(part, part)
        else:
            builder.text(part)
            
    # Send the post to BlueSky
    resp = client.send_post(builder)
    return resp.uri
