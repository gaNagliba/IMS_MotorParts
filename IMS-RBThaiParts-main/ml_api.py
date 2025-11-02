from flask import Flask, jsonify
import mysql.connector
import pandas as pd
from sklearn.linear_model import LinearRegression
import numpy as np
from datetime import datetime, timedelta
import logging

app = Flask(__name__)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def get_db_connection():
    """Create and return database connection with error handling"""
    try:
        return mysql.connector.connect(
            host="localhost",
            user="root",
            password="masellones",
            port=3307,
            database="inventory_db"
        )
    except Exception as e:
        logger.error(f"Database connection failed: {str(e)}")
        raise

def get_historical_data():
    """Fetch historical inventory data with error handling"""
    try:
        db = get_db_connection()
        query = """
        SELECT date, name, quantity 
        FROM inventory_history
        ORDER BY date
        """
        df = pd.read_sql(query, db)
        return df
    except Exception as e:
        logger.error(f"Failed to fetch historical data: {str(e)}")
        return pd.DataFrame(columns=['date', 'name', 'quantity'])
    finally:
        if 'db' in locals() and db.is_connected():
            db.close()

def train_predictive_model(product_name, historical_df):
    """Train model with error handling"""
    try:
        product_data = historical_df[historical_df['name'] == product_name]
        
        if len(product_data) < 3:
            return None
        
        dates = pd.to_datetime(product_data['date'])
        days = (dates - dates.min()).dt.days.values.reshape(-1, 1)
        quantities = product_data['quantity'].values
        
        model = LinearRegression()
        model.fit(days, quantities)
        return model
    except Exception as e:
        logger.error(f"Model training failed for {product_name}: {str(e)}")
        return None

@app.route('/stock-analysis')
def stock_analysis():
    try:
        historical_df = get_historical_data()
        
        if historical_df.empty:
            return jsonify({"error": "No historical data available"}), 400
        
        unique_products = historical_df['name'].unique()
        results = []
        
        for product in unique_products:
            try:
                model = train_predictive_model(product, historical_df)
                
                if not model:
                    # Fallback calculation
                    product_data = historical_df[historical_df['name'] == product]
                    avg_daily_usage = 0.1 * product_data['quantity'].mean()
                    today_qty = product_data.iloc[-1]['quantity']
                    pred_1d = max(0, today_qty - avg_daily_usage)
                    pred_3d = max(0, today_qty - avg_daily_usage * 3)
                    trend = "decreasing" if pred_3d < today_qty else "stable"
                    method = "fallback"
                else:
                    last_day = (pd.to_datetime(historical_df['date'].max()) - 
                              pd.to_datetime(historical_df['date'].min())).days
                    today_qty = model.predict([[last_day]])[0]
                    pred_1d = model.predict([[last_day + 1]])[0]
                    pred_3d = model.predict([[last_day + 3]])[0]
                    trend = "decreasing" if pred_3d < today_qty else "stable"
                    method = "ML"
                
                results.append({
                    "product": str(product),
                    "today": int(round(today_qty, 1)),
                    "predicted_1d": int(round(max(0, pred_1d), 1)),
                    "predicted_3d": int(round(max(0, pred_3d), 1)),
                    "trend": str(trend),
                    "method": str(method)
                })
            except Exception as e:
                logger.error(f"Failed to process product {product}: {str(e)}")
                continue
                
        return jsonify(results)
    except Exception as e:
        logger.error(f"Stock analysis failed: {str(e)}")
        return jsonify({"error": "Internal server error"}), 500

if __name__ == '__main__':
    app.run(port=5000, debug=True)