import React, { useState, useEffect } from 'react';
import './App.css';
import Login from './login';
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, LineChart, Line, Legend } from 'recharts';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    localStorage.getItem('isLoggedIn') === 'true'
  );
  const [isLoading, setIsLoading] = useState(true);
  const [inventory, setInventory] = useState([]);
  const [salesTrends, setSalesTrends] = useState([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [activePage, setActivePage] = useState('Dashboard');
  const [profile, setProfile] = useState({
    username: '',
    email: '',
  });

  //const
  const [isProductsModalOpen, setIsProductsModalOpen] = useState(false); // Popup
  const [productList, setProductList] = useState([]); // Product list
  const [newProduct, setNewProduct] = useState({ name: '', quantity: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [orders, setOrders] = useState([]);
  const [newOrder, setNewOrder] = useState({ customer: '', product: '', quantity: 1 });
  const [suppliers, setSuppliers] = useState([]);
  const [newSupplier, setNewSupplier] = useState({ name: '', address: '', phone: '' });
  const [stockAnalysis, setStockAnalysis] = useState([]);
  const [isStockAnalysisLoading, setIsStockAnalysisLoading] = useState(false);
  const [stockAnalysisError, setStockAnalysisError] = useState(null);

  //search
  const navigationOptions = [
    { label: 'Home', action: () => setActivePage('Dashboard') },
    { label: 'Add Products', action: () => openProductsModal() },
    { label: 'Add Orders', action: () => setActivePage('Orders') },
    { label: 'Add Supplier', action: () => setActivePage('Suppliers') },
    { label: 'Stock Trends', action: () => setActivePage('Reports') },
    { label: 'Dark Mode', action: () => setActivePage('Settings') },
  ];

//db related
  useEffect(() => {
    if (isLoggedIn) {
      fetch('http://localhost:3001/inventory')
        .then(response => response.json())
        .then(data => {
          setInventory(data);
          setIsLoading(false);
        })
        .catch(error => {
          console.error('Error fetching inventory:', error);
          setIsLoading(false);
        });

      fetch('http://localhost:3001/sales-trends')
        .then(response => response.json())
        .then(data => {
          setSalesTrends(data);
        })
        .catch(error => {
          console.error('Error fetching sales trends:', error);
        });

      const loggedInUsername = localStorage.getItem('username');
      fetch(`http://localhost:3001/user-details?username=${loggedInUsername}`)
        .then(response => response.json())
        .then(data => {
          setProfile({
            username: data.username,
            email: data.email,
          });
        })
        .catch(error => {
          console.error('Error fetching user details:', error);
        });
    }
  }, [isLoggedIn]);

  useEffect(() => {
    if (isLoggedIn && activePage === 'Suppliers') {
      fetch('http://localhost:3001/suppliers')
        .then(res => res.json())
        .then(setSuppliers)
        .catch(console.error);
    }
  }, [isLoggedIn, activePage]);

  useEffect(() => {
    if (isLoggedIn && activePage === 'Orders') {
      fetch('http://localhost:3001/orders')
        .then(res => res.json())
        .then(data => {
          setOrders(Array.isArray(data) ? data : []);
        })
        .catch(console.error);
    }
  }, [isLoggedIn, activePage]);

  useEffect(() => {
  if (isLoggedIn && (activePage === 'Dashboard' || activePage === 'Reports')) {
    setIsStockAnalysisLoading(true);
    fetch('http://localhost:3001/stock-analysis')
      .then(res => {
        if (!res.ok) throw new Error('Network response was not ok');
        return res.json();
      })
      .then(data => {
        const formattedData = data.map(item => ({
          ...item,
          today: Number(item.today),
          predicted_1d: Number(item.predicted_1d),
          predicted_3d: Number(item.predicted_3d)
        }));
        setStockAnalysis(formattedData);
      })
      .catch(err => {
        console.error('Fetch error:', err);
        setStockAnalysisError('Failed to fetch stock analysis');
      })
      .finally(() => setIsStockAnalysisLoading(false));
  }
}, [isLoggedIn, activePage]);

  const handleLogout = () => {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('username');
    setIsLoggedIn(false);
  };

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  // Get Products from db
  const fetchProducts = () => {
    fetch('http://localhost:3001/products')
      .then((response) => response.json())
      .then((data) => setProductList(data))
      .catch((error) => console.error('Error fetching products:', error));
  };

  // Add
  const handleAddProduct = () => {
    if (newProduct.name.trim() !== '' && newProduct.quantity > 0) {
      const productWithDate = {
        ...newProduct,
        date: new Date().toISOString().slice(0, 10)
      };
      fetch('http://localhost:3001/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productWithDate),
      })
        .then((response) => response.json())
        .then((data) => {
          setProductList([...productList, data]);
          setNewProduct({ name: '', quantity: 0 });
        })
        .catch((error) => console.error('Error adding product:', error));
    }
  };

  // Delete
  const handleDeleteProduct = (id) => {
    fetch(`http://localhost:3001/products/${id}`, {
      method: 'DELETE',
    })
      .then(() => {
        setProductList(productList.filter((product) => product.id !== id));
      })
      .catch((error) => console.error('Error deleting product:', error));
  };

  // Edit
  const handleEditProduct = (id, updatedName, updatedQuantity) => {
    fetch(`http://localhost:3001/products/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: updatedName,
        quantity: updatedQuantity,
        date: new Date().toISOString().slice(0, 10)
      }),
    })
      .then(() => {
        setProductList(
          productList.map((product) =>
            product.id === id
              ? { ...product, name: updatedName, quantity: updatedQuantity, date: new Date().toISOString().slice(0, 10) }
              : product
          )
        );
      })
      .catch((error) => console.error('Error updating product:', error));
  };

  const openProductsModal = () => {
    setIsProductsModalOpen(true);
    fetchProducts();
  };

  const closeProductsModal = () => {
    setIsProductsModalOpen(false);
  };

  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    if (value.trim() === '') {
      setSuggestions([]);
      setHighlightedIndex(-1);
      return;
    }
    const filtered = navigationOptions.filter(opt =>
      opt.label.toLowerCase().includes(value.trim().toLowerCase())
    );
    setSuggestions(filtered);
    setHighlightedIndex(-1);
  };

  const handleSearchNavigate = (e) => {
    if (e.key === 'ArrowDown') {
      setHighlightedIndex(idx => Math.min(idx + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      setHighlightedIndex(idx => Math.max(idx - 1, 0));
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        suggestions[highlightedIndex].action();
        setSuggestions([]);
        setSearchTerm('');
      } else {
        const term = searchTerm.trim().toLowerCase();
        const found = navigationOptions.find(opt => opt.label.toLowerCase() === term);
        if (found) found.action();
        setSuggestions([]);
        setSearchTerm('');
      }
    }
  };

  const handleSuggestionClick = (suggestion) => {
    suggestion.action();
    setSuggestions([]);
    setSearchTerm('');
  };

  // Order Navigation
const handleAddOrder = () => {
  if (newOrder.customer.trim() && newOrder.product.trim() && newOrder.quantity > 0) {
    fetch('http://localhost:3001/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newOrder),
    })
      .then(res => {
        if (!res.ok) {
          return res.json().then(data => { throw new Error(data.error || 'Order failed'); });
        }
        return res.json();
      })
      .then(data => {
        setOrders([...orders, data]);
        setNewOrder({ customer: '', product: '', quantity: 1 });
        // Refresh inventory
        fetch('http://localhost:3001/inventory')
          .then(res => res.json())
          .then(setInventory)
          .catch(console.error);
      })
      .catch(err => alert(err.message));
  }
};

  const handleDeleteOrder = (id) => {
    fetch(`http://localhost:3001/orders/${id}`, { method: 'DELETE' })
      .then(() => setOrders(orders.filter(o => o.id !== id)))
      .catch(console.error);
  };

  const handleEditOrder = (id) => {
    const order = orders.find(o => o.id === id);
    if (!order) return;
    const customer = prompt('Edit customer name:', order.customer);
    const product = prompt('Edit product ordered:', order.product);
    const quantity = prompt('Edit quantity:', order.quantity);
    if (customer && product && quantity) {
      fetch(`http://localhost:3001/orders/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer, product, quantity: parseInt(quantity, 10) }),
      })
        .then(() => setOrders(orders.map(o =>
          o.id === id ? { ...o, customer, product, quantity: parseInt(quantity, 10) } : o
        )))
        .catch(console.error);
    }
  };

  // Supplier Navigation
  const handleAddSupplier = () => {
    if (newSupplier.name.trim() && newSupplier.address.trim() && newSupplier.phone.trim()) {
      fetch('http://localhost:3001/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSupplier),
      })
        .then(res => res.json())
        .then(data => {
          setSuppliers([...suppliers, data]);
          setNewSupplier({ name: '', address: '', phone: '' });
        })
        .catch(console.error);
    }
  };

  const handleDeleteSupplier = (id) => {
    fetch(`http://localhost:3001/suppliers/${id}`, { method: 'DELETE' })
      .then(() => setSuppliers(suppliers.filter(s => s.id !== id)))
      .catch(console.error);
  };

  const handleEditSupplier = (id) => {
    const supplier = suppliers.find(s => s.id === id);
    if (!supplier) return;
    const name = prompt('Edit supplier name:', supplier.name);
    const address = prompt('Edit address:', supplier.address);
    const phone = prompt('Edit phone number:', supplier.phone);
    if (name && address && phone) {
      fetch(`http://localhost:3001/suppliers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, address, phone }),
      })
        .then(() => setSuppliers(suppliers.map(s =>
          s.id === id ? { ...s, name, address, phone } : s
        )))
        .catch(console.error);
    }
  };

  if (!isLoggedIn) {
    return <Login onLoginSuccess={() => setIsLoggedIn(true)} />;
  }

  if (isLoading) {
    return <div className="loading-screen">Loading...</div>;
  }

  return (
    <div className={`dashboard ${isDarkMode ? 'dark-mode' : ''}`}>
      {/* Sidebar */}
      <aside className="sidebar">
        <img
        src={require("./images/Rb Speed Thai Parts.jpg")}
        alt="RB Thai Parts Logo"
        className="sidebar-logo"
        />
        <nav className="sidebar-nav">
          <ul>
            <li
              className={activePage === 'Dashboard' ? 'active' : ''}
              onClick={() => setActivePage('Dashboard')}
            >
              Dashboard
            </li>
            <li
              className={activePage === 'Products' ? 'active' : ''}
              onClick={openProductsModal}
            >
              Products
            </li>
            <li
              className={activePage === 'Orders' ? 'active' : ''}
              onClick={() => setActivePage('Orders')}
            >
              Orders
            </li>
            <li
              className={activePage === 'Suppliers' ? 'active' : ''}
              onClick={() => setActivePage('Suppliers')}
            >
              Suppliers
            </li>
            <li
              className={activePage === 'Reports' ? 'active' : ''}
              onClick={() => setActivePage('Reports')}
            >
              Reports
            </li>
            <li
              className={activePage === 'Settings' ? 'active' : ''}
              onClick={() => setActivePage('Settings')}
            >
              Settings
            </li>
          </ul>
        </nav>
        <button onClick={handleLogout} className="logout-button">
          Logout
        </button>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        {/* Header with Search and User Info */}
        <header className="header">
          <div className="header-top">
            <div className="searchbar-container">
              <input
                type="text"
                className="search-bar"
                placeholder="Search..."
                value={searchTerm}
                onChange={handleSearchChange}
                onKeyDown={handleSearchNavigate}
              />
              {suggestions.length > 0 && (
                <ul className="search-suggestions">
                  {suggestions.map((opt, idx) => (
                    <li
                      key={opt.label}
                      className={idx === highlightedIndex ? 'highlighted' : ''}
                      onMouseDown={() => handleSuggestionClick(opt)}
                    >
                      {opt.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="user-info">
              <span>{profile.username}</span>
            </div>
          </div>
        </header>

        {activePage === 'Dashboard' && (
          <>
            {/* Low Stock Alert */}
            {inventory.filter(item => item.quantity < 5).length > 0 && (
              <div
                style={{
                  background: isDarkMode ? '#7f1d1d' : '#fee2e2',
                  color: isDarkMode ? '#fca5a5' : '#b91c1c',
                  border: `1px solid ${isDarkMode ? '#f87171' : '#fca5a5'}`,
                  borderRadius: 8,
                  padding: 16,
                  marginBottom: 18,
                  fontWeight: 500,
                  fontSize: '1rem'
                }}
              >
                <strong>Low Stock:</strong>
                <ul style={{ margin: '8px 0 0 18px' }}>
                  {inventory
                    .filter(item => item.quantity < 5)
                    .map(item => (
                      <li key={item.id || item.name}>
                        {item.name} (Qty: {item.quantity})
                      </li>
                    ))}
                </ul>
              </div>
            )}
            {/* Stats Section */}
            <section className="stats">
              <div className="stat-card">
                <h3>Total Products</h3>
                <p>{inventory.length}</p>
              </div>
              <div className="stat-card">
                <h3>Low Stock</h3>
                <p>{inventory.filter(item => item.quantity < 10).length}</p>
              </div>
              <div className="stat-card">
                <h3>Orders</h3>
                <p>{orders.length}</p>
              </div>
              <div className="stat-card">
                <h3>Total Sales</h3>
                <p>{orders.length}</p>
              </div>
            </section>

            {/* Inventory Levels and Stock Trend */}
            <section className="charts-section">
              <div className="chart-container">
                <h2>Inventory Levels</h2>
                {inventory.length === 0 ? (
                  <p>No inventory data available.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={inventory}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="quantity" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="chart-container">
                <h2>Stock Trend</h2>
                {isStockAnalysisLoading ? (
                  <p>Loading stock trend data...</p>
                ) : stockAnalysisError ? (
                  <p className="error-message">{stockAnalysisError}</p>
                ) : stockAnalysis.length === 0 ? (
                  <p>No Stock trend data available.</p>
                ) : (
                  <div
                    style={{
                      background: isDarkMode ? '#23272f' : '#fff',
                      color: isDarkMode ? '#f3f4f6' : '#23272f',
                      borderRadius: 8,
                      padding: 16,
                      marginBottom: 18,
                      boxShadow: isDarkMode
                        ? '0 2px 8px rgba(0,0,0,0.32)'
                        : '0 2px 8px rgba(0,0,0,0.08)'
                    }}
                  >
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={stockAnalysis}>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#444" : "#ccc"} />
                        <XAxis dataKey="product" stroke={isDarkMode ? "#f3f4f6" : "#23272f"} />
                        <YAxis stroke={isDarkMode ? "#f3f4f6" : "#23272f"} />
                        <Tooltip
                          contentStyle={{
                            background: isDarkMode ? "#23272f" : "#fff",
                            color: isDarkMode ? "#f3f4f6" : "#23272f",
                            border: isDarkMode ? "1px solid #444" : "1px solid #ccc"
                          }}
                        />
                        <Legend
                          wrapperStyle={{
                            color: isDarkMode ? "#f3f4f6" : "#23272f"
                          }}
                        />
                        <Line type="monotone" dataKey="today" stroke="#8884d8" name="Today" />
                        <Line type="monotone" dataKey="predicted_1d" stroke="#82ca9d" name="1 Day" />
                        <Line type="monotone" dataKey="predicted_3d" stroke="#f59e42" name="3 Days" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {activePage === 'Settings' && (
          <section className="settings">
            <h2>Settings</h2>
            <div className="profile-details">
              <h3>Profile Details</h3>
              <p><strong>Username:</strong> {profile.username}</p>
              <p><strong>Email:</strong> {profile.email}</p>
            </div>
            <div className="dark-mode-toggle">
              <h3>Dark Mode</h3>
              <button onClick={toggleDarkMode}>
                {isDarkMode ? 'Disable Dark Mode' : 'Enable Dark Mode'}
              </button>
            </div>
          </section>
        )}

        {activePage === 'Orders' && (
          <section className="orders-section">
            <h2>Orders</h2>
            <div className="order-actions" style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <input
                type="text"
                placeholder="Customer Name"
                value={newOrder.customer}
                onChange={e => setNewOrder({ ...newOrder, customer: e.target.value })}
              />
              <select
                value={newOrder.product}
                onChange={e => setNewOrder({ ...newOrder, product: e.target.value })}
                style={{ minWidth: 150 }}
              >
                <option value="">Select Product</option>
                {inventory.map(item => (
                  <option key={item.id || item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Quantity"
                min="1"
                value={newOrder.quantity}
                onChange={e => setNewOrder({ ...newOrder, quantity: parseInt(e.target.value, 10) || 1 })}
              />
              <button className="modern-button" onClick={handleAddOrder}>Add Order</button>
            </div>
            <div className="orders-box" style={{ background: '#fff', borderRadius: 10, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
              <ul className="orders-list" style={{ listStyle: 'none', padding: 0 }}>
                {orders.length === 0 && <li>No orders yet.</li>}  
                {orders.map(order => (
                  <li key={order.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span>
                      <strong>{order.customer}</strong> ordered <strong>{order.product}</strong> (Qty: {order.quantity})
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="modern-button edit"
                        onClick={() => handleEditOrder(order.id)}
                        disabled={
                          (() => {
                            const item = inventory.find(i => i.name === order.product);
                            return item && item.quantity === 0;
                          })()
                        }
                      >
                        Edit
                      </button>
                      <button className="modern-button delete" onClick={() => handleDeleteOrder(order.id)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {activePage === 'Suppliers' && (
          <section className="suppliers-section">
            <h2>Suppliers</h2>
            <div className="supplier-actions" style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
              <input
                type="text"
                placeholder="Supplier Name"
                value={newSupplier.name}
                onChange={e => setNewSupplier({ ...newSupplier, name: e.target.value })}
              />
              <input
                type="text"
                placeholder="Address"
                value={newSupplier.address}
                onChange={e => setNewSupplier({ ...newSupplier, address: e.target.value })}
              />
              <input
                type="number"
                placeholder="Phone Number"
                value={newSupplier.phone}
                onChange={e => setNewSupplier({ ...newSupplier, phone: e.target.value })}
              />
              <button className="modern-button" onClick={handleAddSupplier}>Add Supplier</button>
            </div>
            <div className="suppliers-box" style={{ background: '#fff', borderRadius: 10, padding: 20, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
              <ul className="suppliers-list" style={{ listStyle: 'none', padding: 0 }}>
                {suppliers.length === 0 && <li>No suppliers yet.</li>}
                {suppliers.map(supplier => (
                  <li key={supplier.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span>
                      <strong>{supplier.name}</strong> | {supplier.address} | {supplier.phone}
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="modern-button edit" onClick={() => handleEditSupplier(supplier.id)}>Edit</button>
                      <button className="modern-button delete" onClick={() => handleDeleteSupplier(supplier.id)}>Delete</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {activePage === 'Reports' && (
          <section className="reports-section">
            <h2>Stock Analysis Report</h2>
            <div
              style={{
                background: isDarkMode ? '#23272f' : '#f5f7fa',
                color: isDarkMode ? '#f3f4f6' : '#23272f',
                borderRadius: 8,
                padding: 16,
                marginBottom: 18,
                maxWidth: 700,
                fontSize: '1rem',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
              }}
            >
              <strong>Stock Prediction (Machine Learning)</strong>
              <br />
              {stockAnalysis?.length > 0 ? (
                <ul style={{ margin: '8px 0 0 18px' }}>
                  <li>
                    <b>Today</b>: Current stock level
                  </li>
                  <li>
                    <b>1 Day</b>: Predicted quantity for next day ({stockAnalysis[0].method === "ML" ? "ML" : "fallback"})
                  </li>
                  <li>
                    <b>3 Days</b>: Predicted quantity for three days ahead
                  </li>
                  <li>
                    <b>Trend</b>: {stockAnalysis[0].trend === "decreasing" ? "Decreasing (3-day < today)" : "Stable (3-day ≥ today)"}
                  </li>
                </ul>
              ) : (
                <span>
                  The system predicts stock levels using machine learning when sufficient data exists.
                </span>
              )}
            </div>

            {isStockAnalysisLoading ? (
              <p>Loading stock analysis data...</p>
            ) : stockAnalysisError ? (
              <p className="error-message">{stockAnalysisError}</p>
            ) : (
              <div className="stock-analysis-content">
                <h3>Stock Analysis Overview</h3>
                {stockAnalysis?.length > 0 ? (
                  <>
                    <div style={{ height: 400, marginBottom: 24 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stockAnalysis.map(item => ({
                            ...item,
                            today: Number(item.today),
                            predicted_1d: Number(item.predicted_1d),
                            predicted_3d: Number(item.predicted_3d)
                          }))}
                          margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#444" : "#ccc"} />
                          <XAxis 
                            dataKey="product" 
                            angle={-45} 
                            textAnchor="end" 
                            height={70}
                            tick={{ fontSize: 12 }}
                            stroke={isDarkMode ? "#f3f4f6" : "#23272f"}
                          />
                          <YAxis stroke={isDarkMode ? "#f3f4f6" : "#23272f"} />
                          <Tooltip
                            contentStyle={{
                              background: isDarkMode ? "#23272f" : "#fff",
                              color: isDarkMode ? "#f3f4f6" : "#23272f",
                              border: isDarkMode ? "1px solid #444" : "1px solid #ccc"
                            }}
                          />
                          <Legend />
                          <Bar dataKey="today" fill="#8884d8" name="Today" />
                          <Bar dataKey="predicted_1d" fill="#82ca9d" name="1 Day" />
                          <Bar dataKey="predicted_3d" fill="#f59e42" name="3 Days" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{
                      background: isDarkMode ? '#23272f' : '#fff',
                      color: isDarkMode ? '#f3f4f6' : '#23272f',
                      borderRadius: 8,
                      padding: 16,
                      boxShadow: isDarkMode ? '0 2px 8px rgba(0,0,0,0.32)' : '0 2px 8px rgba(0,0,0,0.08)'
                    }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                          <tr>
                            <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>Product</th>
                            <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>Today</th>
                            <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>1 Day</th>
                            <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>3 Days</th>
                            <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>Trend</th>
                            <th style={{ textAlign: 'left', padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>Method</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stockAnalysis.map((item, index) => (
                            <tr key={index}>
                              <td style={{ padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>{item.product}</td>
                              <td style={{ padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>{item.today}</td>
                              <td style={{ padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>{item.predicted_1d}</td>
                              <td style={{ padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>{item.predicted_3d}</td>
                              <td style={{ padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>{item.trend}</td>
                              <td style={{ padding: '8px 12px', borderBottom: `1px solid ${isDarkMode ? '#444' : '#ddd'}` }}>{item.method}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p>No stock analysis data available.</p>
                )}
              </div>
            )}
          </section>
        )}

        {activePage !== 'Dashboard' && activePage !== 'Settings' && activePage !== 'Suppliers' && activePage !== 'Orders' && activePage !== 'Reports' && (
          <section>
            <h2>{activePage}</h2>
            <p>Content for {activePage} is under construction.</p>
          </section>
        )}
      </main>

      {/* Product Popup */}
      {isProductsModalOpen && (
        <div className={`modal ${isProductsModalOpen ? 'show' : ''}`}>
          <div className="modal-content">
            <h2>Products</h2>
            <button className="close-button" onClick={closeProductsModal}>
              &times;
            </button>
            <div className="product-actions">
              <input
                type="text"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                placeholder="Product Name"
              />
              <input
                type="number"
                value={newProduct.quantity}
                onChange={(e) => setNewProduct({ ...newProduct, quantity: parseInt(e.target.value, 10) })}
                placeholder="Quantity"
                min="1"
              />
              <button className="modern-button" onClick={handleAddProduct}>Add Product</button>
            </div>
            <ul className="product-list">
              {productList.map((product) => (
                <li key={product.id}>
                  <span>{product.name} (Qty: {product.quantity})</span>
                  <div className="product-buttons">
                    <button
                      className="modern-button edit"
                      onClick={() => {
                        const updatedName = prompt('Edit product name:', product.name);
                        const updatedQuantity = prompt('Edit product quantity:', product.quantity);
                        if (updatedName && updatedQuantity) {
                          handleEditProduct(product.id, updatedName, parseInt(updatedQuantity, 10));
                        }
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="modern-button delete"
                      onClick={() => handleDeleteProduct(product.id)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
