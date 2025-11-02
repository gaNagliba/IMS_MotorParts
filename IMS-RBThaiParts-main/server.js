const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const router = express.Router();
const axios = require('axios');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'build')));

// MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root', // MySQL username
  password: 'masellones', // MySQL password
  port: 3307, // MySQL port
  database: 'inventory_db', // MySQL Db name
});

const handleDBError = (res, message, err) => {
  console.error(`${message}:`, err);
  res.status(500).json({ error: message, details: err.message });
};

const rollback = (db, res, message, err) => {
  db.rollback(() => {
    handleDBError(res, `ROLLBACK: ${message}`, err);
  });
};

const commit = (db, res, data) => {
  db.commit(err => {
    if (err) {
      return rollback(db, res, 'Commit failed', err);
    }
    res.json(data || { success: true, message: 'Operation completed' });
  });
};

db.connect(err => {
  if (err) {
    console.error('Error connecting to MySQL:', err);
    return;
  }
  console.log('Connected to MySQL');
});

// Login
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  const query = 'SELECT * FROM users WHERE username = ? AND password = ?';
  db.query(query, [username, password], (err, results) => {
    if (err) {
      console.error(err);
      res.status(500).send('Error logging in');
    } else if (results.length > 0) {
      res.json({ success: true, message: 'Login successful' });
    } else {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
  });
});

// Register
app.post('/register', (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  const checkQuery = 'SELECT * FROM users WHERE username = ? OR email = ?';
  db.query(checkQuery, [username, email], (err, results) => {
    if (err) {
      console.error('Error checking user:', err);
      return res.status(500).json({ error: 'Database error.' });
    }
    if (results.length > 0) {
      return res.status(409).json({ error: 'Username or email already exists.' });
    }
    const insertQuery = 'INSERT INTO users (username, email, password) VALUES (?, ?, ?)';
    db.query(insertQuery, [username, email, password], (err, result) => {
      if (err) {
        console.error('Error registering user:', err);
        return res.status(500).json({ error: 'Registration failed.' });
      }
      res.status(201).json({ success: true, message: 'Registration successful.' });
    });
  });
});

app.get('/inventory', (req, res) => {
  const query = 'SELECT name, quantity, category FROM inventory';
  db.query(query, (err, results) => {
    if (err) {
      console.error(err);
      res.status(500).send('Error fetching inventory');
    } else {
      res.json(results);
    }
  });
});

app.get('/inventory/:id', (req, res) => {
  const id = req.params.id;
  const query = 'SELECT * FROM inventory WHERE id = ?';
  db.query(query, [id], (err, results) => {
    if (err) {
      console.error(err);
      res.status(500).send('Error fetching inventory item');
    } else {
      res.json(results);
    }
  });
});

// Sales trends
app.get('/sales-trends', (req, res) => {
  const query = 'SELECT month, sales FROM sales_trends';
  db.query(query, (err, results) => {
    if (err) {
      console.error('Error fetching sales trends:', err);
      res.status(500).send('Error fetching sales trends');
    } else {
      res.json(results);
    }
  });
});

// User details
app.get('/user-details', (req, res) => {
  const username = req.query.username;
  if (!username) {
    return res.status(400).send('Username is required');
  }

  const query = 'SELECT username, email FROM users WHERE username = ?';
  db.query(query, [username], (err, results) => {
    if (err) {
      console.error('Error fetching user details:', err);
      res.status(500).send('Error fetching user details');
    } else if (results.length > 0) {
      res.json(results[0]);
    } else {
      res.status(404).send('User not found');
    }
  });
});

// Add
app.post('/products', (req, res) => {
  const { name, quantity } = req.body;
  if (!name || quantity === undefined) {
    return res.status(400).json({ error: 'Name and quantity are required' });
  }

  db.beginTransaction(err => {
    if (err) return handleDBError(res, 'Transaction start failed', err);

    // 1. Insert into inventory
    db.query(
      'INSERT INTO inventory (name, quantity) VALUES (?, ?)',
      [name, quantity],
      (err, result) => {
        if (err) return rollback(db, res, 'Product creation failed', err);

        const productId = result.insertId;

        // 2. Record in history (now including name)
        db.query(
          'INSERT INTO inventory_history (product_id, name, quantity, change_type) VALUES (?, ?, ?, "create")',
          [productId, name, quantity],
          (err) => {
            if (err) return rollback(db, res, 'History record failed', err);
            commit(db, res, { id: productId, name, quantity });
          }
        );
      }
    );
  });
});

// Get All
app.get('/products', (req, res) => {
  const query = 'SELECT * FROM inventory';
  db.query(query, (err, results) => {
    if (err) {
      console.error('Error fetching products:', err);
      res.status(500).send('Error fetching products');
    } else {
      res.json(results);
    }
  });
});

// Delete
app.delete('/products/:id', (req, res) => {
  const { id } = req.params;

  db.beginTransaction(err => {
    if (err) return handleDBError(res, 'Transaction start failed', err);

    // 1. Get product info for history
    db.query(
      'SELECT name, quantity FROM inventory WHERE id = ?', // Added name to SELECT
      [id],
      (err, results) => {
        if (err) return rollback(db, res, 'Fetch failed', err);
        if (results.length === 0) return res.status(404).json({ error: 'Product not found' });

        const { name, quantity } = results[0]; // Destructure name and quantity

        // 2. Record deletion in history (now including name)
        db.query(
          'INSERT INTO inventory_history (product_id, name, quantity, change_type) VALUES (?, ?, ?, "delete")',
          [id, name, quantity],
          (err) => {
            if (err) return rollback(db, res, 'History record failed', err);

            // 3. Delete from inventory
            db.query(
              'DELETE FROM inventory WHERE id = ?',
              [id],
              (err) => {
                if (err) return rollback(db, res, 'Deletion failed', err);
                commit(db, res, { message: 'Product deleted' });
              }
            );
          }
        );
      }
    );
  });
});

// Edit
app.put('/products/:id', (req, res) => {
  const { id } = req.params;
  const { quantity, adjustment } = req.body;

  db.beginTransaction(err => {
    if (err) return handleDBError(res, 'Transaction start failed', err);

    const query = adjustment 
      ? 'UPDATE inventory SET quantity = quantity + ? WHERE id = ?' 
      : 'UPDATE inventory SET quantity = ? WHERE id = ?';

    // 1. Update inventory
    db.query(query, [quantity, id], (err) => {
      if (err) return rollback(db, res, 'Update failed', err);

      // 2. Get updated product info (including name)
      db.query(
        'SELECT name, quantity FROM inventory WHERE id = ?', // Added name to SELECT
        [id],
        (err, results) => {
          if (err) return rollback(db, res, 'Fetch failed', err);
          if (results.length === 0) return rollback(db, res, 'Product not found');

          const { name, quantity: newQuantity } = results[0]; // Destructure name and quantity

          // 3. Record in history (now including name)
          db.query(
            'INSERT INTO inventory_history (product_id, name, quantity, change_type) VALUES (?, ?, ?, ?)',
            [id, name, newQuantity, adjustment ? 'adjust' : 'update'],
            (err) => {
              if (err) return rollback(db, res, 'History record failed', err);
              commit(db, res, { id, name, quantity: newQuantity }); // Include name in response
            }
          );
        }
      );
    });
  });
});
// Supplier routes
// fetch all suppliers
router.get('/', (req, res) => {
  db.query('SELECT * FROM suppliers', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// Add supplier
router.post('/', (req, res) => {
  const { name, address, phone } = req.body;
  db.query(
    'INSERT INTO suppliers (name, address, phone) VALUES (?, ?, ?)',
    [name, address, phone],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: result.insertId, name, address, phone });
    }
  );
});

// Delete supplier
router.delete('/:id', (req, res) => {
  db.query('DELETE FROM suppliers WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.sendStatus(204);
  });
});

// Edit supplier
router.put('/:id', (req, res) => {
  const { name, address, phone } = req.body;
  db.query(
    'UPDATE suppliers SET name = ?, address = ?, phone = ? WHERE id = ?',
    [name, address, phone, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.sendStatus(200);
    }
  );
});

app.use('/suppliers', router);

// Orders routes
app.get('/orders', (req, res) => {
  db.query('SELECT * FROM orders', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// add orders
app.post('/orders', (req, res) => {
  const { customer, product, quantity } = req.body;
  
  db.beginTransaction(err => {
    if (err) return handleDBError(res, 'Transaction start failed', err);

    // check inventory
    db.query('SELECT id, quantity FROM inventory WHERE name = ?', [product], (err, results) => {
      if (err) return rollback(db, res, 'Inventory check failed', err);
      if (!results.length || results[0].quantity < quantity) {
        return rollback(db, res, 'Not enough inventory', new Error('Not enough inventory'));
      }

      const productId = results[0].id;
      const currentQuantity = results[0].quantity;
      const newQuantity = currentQuantity - quantity;

      // Update inventory
      db.query(
        'UPDATE inventory SET quantity = ? WHERE id = ?',
        [newQuantity, productId],
        (err) => {
          if (err) return rollback(db, res, 'Inventory update failed', err);

          // Record in inventory_history
          db.query(
            'INSERT INTO inventory_history (product_id, name, quantity, change_type, notes) VALUES (?, ?, ?, "order", ?)',
            [productId, product, newQuantity, `Order by ${customer}`],
            (err) => {
              if (err) return rollback(db, res, 'History record failed', err);

              // Create the order
              db.query(
                'INSERT INTO orders (customer, product, quantity) VALUES (?, ?, ?)',
                [customer, product, quantity],
                (err, result) => {
                  if (err) return rollback(db, res, 'Order creation failed', err);
                  commit(db, res, { 
                    id: result.insertId, 
                    customer, 
                    product, 
                    quantity 
                  });
                }
              );
            }
          );
        }
      );
    });
  });
});

//delete orders
app.delete('/orders/:id', (req, res) => {
  const orderId = req.params.id;

  db.beginTransaction(err => {
    if (err) return handleDBError(res, 'Transaction start failed', err);

    // order details
    db.query('SELECT product, quantity FROM orders WHERE id = ?', [orderId], (err, results) => {
      if (err) return rollback(db, res, 'Order fetch failed', err);
      if (!results.length) return rollback(db, res, 'Order not found', new Error('Order not found'));

      const { product, quantity } = results[0];

      // return items to inventory
      db.query(
        'UPDATE inventory SET quantity = quantity + ? WHERE name = ?',
        [quantity, product],
        (err) => {
          if (err) return rollback(db, res, 'Inventory update failed', err);

          // fetch current inventory history
          db.query(
            'SELECT id, quantity FROM inventory WHERE name = ?',
            [product],
            (err, results) => {
              if (err) return rollback(db, res, 'Inventory fetch failed', err);
              if (!results.length) return rollback(db, res, 'Product not found', new Error('Product not found'));

              const productId = results[0].id;
              const currentQuantity = results[0].quantity;

              // record to inventory history
              db.query(
                'INSERT INTO inventory_history (product_id, name, quantity, change_type, notes) VALUES (?, ?, ?, "order_cancel", ?)',
                [productId, product, currentQuantity, `Order ${orderId} canceled`],
                (err) => {
                  if (err) return rollback(db, res, 'History record failed', err);

                  // delete order
                  db.query(
                    'DELETE FROM orders WHERE id = ?',
                    [orderId],
                    (err) => {
                      if (err) return rollback(db, res, 'Order deletion failed', err);
                      commit(db, res, { message: 'Order deleted' });
                    }
                  );
                }
              );
            }
          );
        }
      );
    });
  });
});

//edit orders
app.put('/orders/:id', (req, res) => {
  const { customer, product, quantity } = req.body;
  const orderId = req.params.id;

  db.beginTransaction(err => {
    if (err) return handleDBError(res, 'Transaction start failed', err);

    // Get old order details
    db.query('SELECT product, quantity FROM orders WHERE id = ?', [orderId], (err, results) => {
      if (err) return rollback(db, res, 'Order fetch failed', err);
      if (!results.length) return rollback(db, res, 'Order not found', new Error('Order not found'));

      const oldOrder = results[0];
      const oldProduct = oldOrder.product;
      const oldQuantity = oldOrder.quantity;

      // Handle product change if needed
      if (oldProduct !== product) {
        // Return old product to inventory
        db.query(
          'UPDATE inventory SET quantity = quantity + ? WHERE name = ?',
          [oldQuantity, oldProduct],
          (err) => {
            if (err) return rollback(db, res, 'Inventory revert failed', err);

            // Record in history
            db.query(
              'SELECT id, quantity FROM inventory WHERE name = ?', 
              [oldProduct],
              (err, results) => {
                if (err) return rollback(db, res, 'Inventory fetch failed', err);
                if (!results.length) return rollback(db, res, 'Product not found', new Error('Product not found'));

                db.query(
                  'INSERT INTO inventory_history (product_id, name, quantity, change_type, notes) VALUES (?, ?, ?, "order_update", ?)',
                  [results[0].id, oldProduct, results[0].quantity, `Order ${orderId} canceled`],
                  (err) => {
                    if (err) return rollback(db, res, 'History record failed', err);
                    processNewOrder();
                  }
                );
              }
            );
          }
        );
      } else {
        processNewOrder();
      }

      function processNewOrder() {
        // Check new product inventory
        db.query('SELECT id, quantity FROM inventory WHERE name = ?', [product], (err, results) => {
          if (err) return rollback(db, res, 'Inventory check failed', err);
          if (!results.length) return rollback(db, res, 'Product not found', new Error('Product not found'));

          const productId = results[0].id;
          const currentQuantity = results[0].quantity;
          const diff = quantity - (oldProduct === product ? oldQuantity : 0);

          if (diff > currentQuantity) {
            return rollback(db, res, 'Not enough inventory', new Error('Not enough inventory'));
          }

          const newQuantity = currentQuantity - diff;

          // Update inventory
          db.query(
            'UPDATE inventory SET quantity = ? WHERE id = ?',
            [newQuantity, productId],
            (err) => {
              if (err) return rollback(db, res, 'Inventory update failed', err);

              // Record in history
              db.query(
                'INSERT INTO inventory_history (product_id, name, quantity, change_type, notes) VALUES (?, ?, ?, "order", ?)',
                [productId, product, newQuantity, `Order ${orderId} by ${customer}`],
                (err) => {
                  if (err) return rollback(db, res, 'History record failed', err);

                  // Update the order
                  db.query(
                    'UPDATE orders SET customer = ?, product = ?, quantity = ? WHERE id = ?',
                    [customer, product, quantity, orderId],
                    (err) => {
                      if (err) return rollback(db, res, 'Order update failed', err);
                      commit(db, res, { message: 'Order updated' });
                    }
                  );
                }
              );
            }
          );
        });
      }
    });
  });
});

app.get('/stock-analysis', async (req, res) => {
  try {
    const response = await axios.get('http://localhost:5000/stock-analysis');
    
    const predictions = response.data.map(item => ({
      product: String(item.product),
      today: Number(item.today) || 0,
      predicted_1d: Number(item.predicted_1d) || 0,
      predicted_3d: Number(item.predicted_3d) || 0,
      trend: String(item.trend),
      method: String(item.method)
    }));

    res.json(predictions);
  } catch (error) {
    console.error('Error calling ML API:', error);
    res.status(500).json({ 
      error: 'Failed to get predictions',
      details: error.message 
    });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});