import sqlite3
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
import sys

# Configure static folder pointing to the Vite build directory
app = Flask(__name__, static_folder='../frontend/dist', static_url_path='/')
# Enable CORS so the React frontend can query the API (still useful for local development)
CORS(app)


DB_PATH = 'expenses.db'

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create expenses table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            amount REAL NOT NULL,
            category TEXT NOT NULL,
            date TEXT NOT NULL
        )
    ''')
    
    # Create settings table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    ''')
    
    # Insert default budget if not exists
    cursor.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', ('budget', '2000'))
    
    conn.commit()
    conn.close()

# API Endpoints
@app.route('/api/expenses', methods=['GET'])
def get_expenses():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT id, name, amount, category, date FROM expenses ORDER BY date DESC')
    rows = cursor.fetchall()
    conn.close()
    
    expenses = []
    for row in rows:
        expenses.append({
            'id': row['id'],
            'name': row['name'],
            'amount': row['amount'],
            'category': row['category'],
            'date': row['date']
        })
    return jsonify(expenses)

@app.route('/api/expenses', methods=['POST'])
def add_expense():
    data = request.json
    if not data or not data.get('name') or not data.get('amount') or not data.get('category'):
        return jsonify({'error': 'Invalid request data'}), 400
        
    expense_id = data.get('id')
    name = data['name']
    amount = float(data['amount'])
    category = data['category']
    date = data.get('date')
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT INTO expenses (id, name, amount, category, date) VALUES (?, ?, ?, ?, ?)',
        (expense_id, name, amount, category, date)
    )
    conn.commit()
    conn.close()
    return jsonify({'status': 'success', 'message': 'Expense added successfully'}), 201

@app.route('/api/expenses/<id>', methods=['DELETE'])
def delete_expense(id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM expenses WHERE id = ?', (id,))
    deleted = cursor.rowcount > 0
    conn.commit()
    conn.close()
    
    if deleted:
        return jsonify({'status': 'success', 'message': 'Expense deleted successfully'}), 200
    else:
        return jsonify({'error': 'Expense not found'}), 404

@app.route('/api/expenses', methods=['DELETE'])
def delete_all_expenses():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM expenses')
    conn.commit()
    conn.close()
    return jsonify({'status': 'success', 'message': 'All expenses deleted successfully'}), 200

@app.route('/api/budget', methods=['GET'])
def get_budget():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT value FROM settings WHERE key = ?', ('budget',))
    row = cursor.fetchone()
    conn.close()
    
    budget = row['value'] if row else '2000'
    return jsonify({'budget': budget})

@app.route('/api/budget', methods=['POST'])
def update_budget():
    data = request.json
    if not data or 'budget' not in data:
        return jsonify({'error': 'Invalid budget data'}), 400
        
    budget_value = str(data['budget'])
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
        ('budget', budget_value)
    )
    conn.commit()
    conn.close()
# Serve static frontend files
@app.route('/')
@app.route('/<path:path>')
def serve_frontend(path=''):
    if path != "" and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    else:
        return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    init_db()
    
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

