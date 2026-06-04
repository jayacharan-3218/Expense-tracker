import os
import sys
from app import app, init_db
from expense import Expense

def main():
    init_db()
    
    # Run in debug/development mode if explicitly requested
    is_debug = '--debug' in sys.argv or os.environ.get('FLASK_DEBUG') == '1' or os.environ.get('FLASK_ENV') == 'development'
    
    port = int(os.environ.get('PORT', 5000))
    if is_debug:
        print(f"Starting Expense Tracker API Server in development mode on port {port}...")
        app.run(host='0.0.0.0', port=port, debug=True)
    else:
        print(f"Starting production API server using Waitress on port {port}...")
        try:
            from waitress import serve
            serve(app, host='0.0.0.0', port=port)
        except ImportError:
            print("Warning: waitress is not installed. Falling back to Flask server.")
            app.run(host='0.0.0.0', port=port, debug=False)


if __name__ == "__main__":
    main()
