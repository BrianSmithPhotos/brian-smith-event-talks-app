import os
import time
from flask import Flask, jsonify, render_template, request
from dotenv import load_dotenv

# Import our custom helper modules
from feed import fetch_release_notes
from bluesky import post_to_bluesky

# Load environment variables from .env if present
load_dotenv()

app = Flask(__name__)

# Simple in-memory cache for release notes
# Structure: {'timestamp': float, 'data': list}
cache = {'timestamp': 0, 'data': []}
CACHE_DURATION_SECS = 600  # 10 minutes

@app.route('/')
def index():
    # Detect if BlueSky credentials are set in environment variables
    env_configured = bool(os.getenv('BLUESKY_HANDLE') and os.getenv('BLUESKY_APP_PASSWORD'))
    return render_template('index.html', env_configured=env_configured)

@app.route('/api/notes')
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is valid and refresh not requested
    if not force_refresh and cache['data'] and (current_time - cache['timestamp'] < CACHE_DURATION_SECS):
        return jsonify({
            'success': True,
            'source': 'cache',
            'notes': cache['data']
        })
        
    # Fetch fresh notes
    notes, error = fetch_release_notes()
    if error:
        return jsonify({
            'success': False,
            'error': f"Failed to fetch release notes: {error}"
        }), 500
        
    # Update cache
    cache['data'] = notes
    cache['timestamp'] = current_time
    
    return jsonify({
        'success': True,
        'source': 'network',
        'notes': notes
    })

@app.route('/api/post-bluesky', methods=['POST'])
def post_bluesky_update():
    data = request.json or {}
    text = data.get('text')
    handle = data.get('handle') or None
    app_password = data.get('app_password') or None
    
    if not text:
        return jsonify({
            'success': False,
            'error': 'Post text is required'
        }), 400
        
    # Verify BlueSky handle and App Password are provided somewhere
    # Either explicitly from frontend, or in the env variables
    has_env = bool(os.getenv('BLUESKY_HANDLE') and os.getenv('BLUESKY_APP_PASSWORD'))
    if not (handle and app_password) and not has_env:
        return jsonify({
            'success': False,
            'error': 'BlueSky handle and App Password must be provided either in settings or on the server env.'
        }), 400
        
    try:
        post_uri = post_to_bluesky(text, handle, app_password)
        return jsonify({
            'success': True,
            'uri': post_uri
        })
    except Exception as e:
        # Provide a user-friendly error message
        err_msg = str(e)
        if "Authentication Required" in err_msg or "Invalid identifier" in err_msg or "BadCredentials" in err_msg:
            err_msg = "Invalid BlueSky handle or App Password. Please check your credentials."
        return jsonify({
            'success': False,
            'error': err_msg
        }), 500

if __name__ == '__main__':
    # Run the server locally on port 5000
    app.run(debug=True, host='0.0.0.0', port=5000)
