import subprocess
import sys
import os
import time

def main():
    print("==================================================")
    print("   Starting Expense Tracker Application Suite   ")
    print("==================================================")
    
    root_dir = os.path.dirname(os.path.abspath(__file__))
    backend_dir = os.path.join(root_dir, 'backend')
    frontend_dir = os.path.join(root_dir, 'frontend')
    
    # 1. Start the Flask backend API
    print("\n[1/2] Starting Python Flask API backend...")
    backend_process = subprocess.Popen(
        [sys.executable, 'expense_tracker.py'],
        cwd=backend_dir
    )
    time.sleep(1.5)
    
    # 2. Start the Vite React frontend
    print("\n[2/2] Starting Vite React frontend dev server...")
    
    # Prepare environment variables (ensure Node.js is on PATH)
    env = os.environ.copy()
    node_path = r"C:\Program Files\nodejs"
    if os.path.exists(node_path) and node_path not in env.get('PATH', ''):
        env['PATH'] = env.get('PATH', '') + os.pathsep + node_path
        
    npm_cmd = r"C:\Program Files\nodejs\npm.cmd" if os.name == 'nt' else 'npm'
    
    frontend_process = subprocess.Popen(
        [npm_cmd, 'run', 'dev'],
        cwd=frontend_dir,
        env=env
    )
    
    print("\n--------------------------------------------------")
    print("Server running successfully!")
    print("Frontend: http://localhost:5173")
    print("Backend API: http://127.0.0.1:5000")
    print("Press Ctrl+C to stop both servers.")
    print("--------------------------------------------------\n")
    
    try:
        # Keep orchestrator running to monitor child processes
        while True:
            if backend_process.poll() is not None:
                print("\n[Error] Backend API server stopped unexpectedly.")
                break
            if frontend_process.poll() is not None:
                print("\n[Error] Frontend React server stopped unexpectedly.")
                break
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping Expense Tracker Application...")
    finally:
        # Terminate child processes cleanly on exit
        backend_process.terminate()
        frontend_process.terminate()
        
        # Give them a moment to exit
        time.sleep(0.5)
        print("Both servers have shut down successfully. Goodbye!")

if __name__ == '__main__':
    main()
