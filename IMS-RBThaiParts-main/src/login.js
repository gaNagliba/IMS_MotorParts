// filepath: c:\Users\Acer\Desktop\react\my-app\src\Login.js
import React, { useState } from 'react';
import './login.css';

function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Register modal state
  const [showRegister, setShowRegister] = useState(false);
  const [registerData, setRegisterData] = useState({ username: '', password: '', email: '' });
  const [registerError, setRegisterError] = useState('');
  const [registerSuccess, setRegisterSuccess] = useState('');

  const handleLogin = (e) => {
    e.preventDefault();
    setIsLoading(true);
    fetch('http://localhost:3001/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
      .then(response => {
        if (!response.ok) throw new Error('Invalid credentials');
        return response.json();
      })
      .then(() => {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('username', username);
        onLoginSuccess();
      })
      .catch(err => {
        setError(err.message);
        setIsLoading(false);
      });
  };

  const handleRegister = (e) => {
    e.preventDefault();
    setRegisterError('');
    setRegisterSuccess('');
    if (!registerData.username || !registerData.password || !registerData.email) {
      setRegisterError('All fields are required.');
      return;
    }
    fetch('http://localhost:3001/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerData),
    })
      .then(response => response.json().then(data => ({ ok: response.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || 'Registration failed');
        setRegisterSuccess('Registration successful! You can now log in.');
        setRegisterData({ username: '', password: '', email: '' });
      })
      .catch(err => setRegisterError(err.message));
  };

  if (isLoading) {
    return <div className="loading-screen">Logging in...</div>;
  }

  return (
    <div className="login-container">
      <h2>Login</h2>
      <form onSubmit={handleLogin}>
        <div>
          <label>Username:</label>
          <input
            type="text"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
          />
        </div>
        <div>
          <label>Password:</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p className="error">{error}</p>}
        <button type="submit">Login</button>
      </form>
      <button
        className="register-link"
        type="button"
        onClick={() => {
          console.log('Register button clicked');
          setShowRegister(true);
        }}
      >
        Register
      </button>

      {showRegister && (
        <div className="register-modal" onClick={() => setShowRegister(false)}>
          {console.log('Register modal should be visible')}
          <div className="register-modal-content" onClick={e => e.stopPropagation()}>
            <h2>Register</h2>
            <button className="close-button" onClick={() => setShowRegister(false)}>&times;</button>
            <form onSubmit={handleRegister}>
              <div>
                <label>Username:</label>
                <input
                  type="text"
                  value={registerData.username}
                  onChange={e => setRegisterData({ ...registerData, username: e.target.value })}
                  required
                />
              </div>
              <div>
                <label>Email:</label>
                <input
                  type="email"
                  value={registerData.email}
                  onChange={e => setRegisterData({ ...registerData, email: e.target.value })}
                  required
                />
              </div>
              <div>
                <label>Password:</label>
                <input
                  type="password"
                  value={registerData.password}
                  onChange={e => setRegisterData({ ...registerData, password: e.target.value })}
                  required
                />
              </div>
              {registerError && <p className="error">{registerError}</p>}
              {registerSuccess && <p className="success">{registerSuccess}</p>}
              <button type="submit">Register</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;