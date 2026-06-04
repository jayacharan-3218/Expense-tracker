import os
import sys
from app import app, init_db
from expense import Expense

def main():
    init_db()
    
    # Run in debug/development mode if explicitly requested
    is_debug = '--debug' in sys.argv or os.environ.get('FLASK_DEBUG') == '1' or os.environ.get('FLASK_ENV') == 'development'
    
    if is_debug:
        print("Starting Expense Tracker API Server in development mode...")
        app.run(host='0.0.0.0', port=5000, debug=True)
    else:
        print("Starting production API server using Waitress on port 5000...")
        try:
            from waitress import serve
            serve(app, host='0.0.0.0', port=5000)
        except ImportError:
            print("Warning: waitress is not installed. Falling back to Flask server.")
            app.run(host='0.0.0.0', port=5000, debug=False)

if __name__ == "__main__":
    main()
