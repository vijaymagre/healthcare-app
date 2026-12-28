
import { useEffect, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid
} from "recharts";
import {
  Activity, Users, LayoutDashboard, UserPlus, Search,
  HeartPulse, Menu, RefreshCw, Database, Pencil, Trash2,
  X, LogOut, LockKeyhole
} from "lucide-react";
import "./App.css";

const API = "";

function App() {
  const [token, setToken] = useState("");
  const [admin, setAdmin] = useState(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  const [patients, setPatients] = useState([]);
  const [health, setHealth] = useState("Checking");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState("Dashboard");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", age: "", email: "" });

  function logout() {
    localStorage.removeItem("healthcare_token");
    localStorage.removeItem("healthcare_admin");
    setToken("");
    setAdmin(null);
    setPatients([]);
    setPage("Dashboard");
    setError("");
    setMessage("");
  }

  async function loadData(authToken) {
    if (!authToken) return;

    setLoading(true);
    try {
      const [p, h] = await Promise.all([
        fetch(`${API}/patients`, {
          headers: { Authorization: `Bearer ${authToken}` }
        }),
        fetch(`${API}/health`)
      ]);

      if (p.status === 401) {
        logout();
        throw new Error("Session expired. Please login again.");
      }

      if (!p.ok) throw new Error("Patient API failed");

      setPatients(await p.json());
      setHealth(h.ok ? "Connected" : "Disconnected");
      setError("");
    } catch (err) {
      setError(err.message || "Backend connection failed.");
      setHealth("Disconnected");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const savedToken = localStorage.getItem("healthcare_token");
    const savedAdmin = localStorage.getItem("healthcare_admin");

    if (savedToken) {
      setToken(savedToken);

      if (savedAdmin) {
        try {
          setAdmin(JSON.parse(savedAdmin));
        } catch {
          localStorage.removeItem("healthcare_admin");
        }
      }

      loadData(savedToken);
    } else {
      setLoading(false);
    }
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed");
      }

      localStorage.setItem("healthcare_token", data.token);
      localStorage.setItem("healthcare_admin", JSON.stringify(data.admin));

      setToken(data.token);
      setAdmin(data.admin);
      setLoginPassword("");
      setPage("Dashboard");
      setError("");

      await loadData(data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoginLoading(false);
    }
  }

  function showMessage(text) {
    setMessage(text);
    setTimeout(() => setMessage(""), 4000);
  }

  function openAddForm() {
    setEditing(null);
    setForm({ name: "", age: "", email: "" });
    setPage("Add Patient");
  }

  function openEditForm(patient) {
    setEditing(patient.id);
    setForm({
      name: patient.name,
      age: String(patient.age),
      email: patient.email
    });
    setPage("Edit Patient");
  }

  async function savePatient(e) {
    e.preventDefault();

    const url = editing ? `/patients/${editing}` : "/patients";
    const method = editing ? "PUT" : "POST";

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: form.name.trim(),
          age: Number(form.age),
          email: form.email.trim()
        })
      });

      const data = await response.json();

      if (response.status === 401) {
        logout();
        throw new Error("Session expired. Please login again.");
      }

      if (!response.ok) throw new Error(data.error || "Save failed");

      await loadData(token);
      setPage("Patients");
      showMessage(editing ? "Patient updated successfully!" : "Patient added successfully!");
      setEditing(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deletePatient(id) {
    if (!window.confirm(`Are you sure you want to delete patient #${id}?`)) return;

    try {
      const response = await fetch(`/patients/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });

      const data = await response.json();

      if (response.status === 401) {
        logout();
        throw new Error("Session expired. Please login again.");
      }

      if (!response.ok) throw new Error(data.error || "Delete failed");

      await loadData(token);
      showMessage("Patient deleted successfully!");
    } catch (err) {
      setError(err.message);
    }
  }

  const ageGroups = [
    { group: "1-18", total: patients.filter(p => p.age <= 18).length },
    { group: "19-30", total: patients.filter(p => p.age >= 19 && p.age <= 30).length },
    { group: "31-45", total: patients.filter(p => p.age >= 31 && p.age <= 45).length },
    { group: "46-60", total: patients.filter(p => p.age >= 46 && p.age <= 60).length },
    { group: "60+", total: patients.filter(p => p.age > 60).length }
  ];

  const filtered = patients.filter(p =>
    `${p.name} ${p.email}`.toLowerCase().includes(search.toLowerCase())
  );

  const nav = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Patients", icon: Users },
    { name: "Add Patient", icon: UserPlus }
  ];

  if (!token) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={handleLogin}>
          <div className="login-logo"><HeartPulse size={32} /></div>
          <h1>Healthcare Admin</h1>
          <p>Sign in to manage your healthcare dashboard</p>

          {error && <div className="alert error">{error}</div>}

          <label>Email Address</label>
          <input
            type="email"
            required
            autoComplete="username"
            placeholder="Enter admin email"
            value={loginEmail}
            onChange={e => setLoginEmail(e.target.value)}
          />

          <label>Password</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Enter password"
            value={loginPassword}
            onChange={e => setLoginPassword(e.target.value)}
          />

          <button className="primary-button login-button" disabled={loginLoading}>
            <LockKeyhole size={17} />
            {loginLoading ? "Signing in..." : "Login"}
          </button>

          <small className="login-footer">Healthcare Management System v1.0.0</small>
        </form>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><HeartPulse /></div>
          <div><strong>HealthCare</strong><small>Management System</small></div>
        </div>

        <p className="nav-heading">MAIN MENU</p>

        {nav.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.name}
              className={`nav-item ${page === item.name ? "active" : ""}`}
              onClick={() => {
                if (item.name === "Add Patient") openAddForm();
                else setPage(item.name);
                setMenuOpen(false);
              }}
            >
              <Icon size={19} /> {item.name}
            </button>
          );
        })}

        <div className="sidebar-bottom">
          <div className="system-card">
            <Activity />
            <strong>System Status</strong>
            <span className={health === "Connected" ? "online" : "offline"}>
              ● {health}
            </span>
          </div>
          <small>Healthcare App v1.0.0</small>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)}>
            <Menu />
          </button>

          <div>
            <h2>{page}</h2>
            <p>Healthcare Management System</p>
          </div>

          <div className="topbar-actions">
            <span className="admin-label">{admin?.name || "Admin"}</span>
            <button className="refresh-button" onClick={() => loadData(token)}>
              <RefreshCw size={17} /> Refresh
            </button>
            <button className="logout-button" onClick={logout}>
              <LogOut size={17} /> Logout
            </button>
          </div>
        </header>

        {message && <div className="alert">{message}</div>}
        {error && <div className="alert error">{error}</div>}

        {page === "Dashboard" && <>
          <section className="welcome">
            <div>
              <h1>Welcome Back, {admin?.name || "Admin"}! 👋</h1>
              <p>Your healthcare overview</p>
            </div>
            <HeartPulse size={48} />
          </section>

          <section className="stats-grid">
            <div className="stat-card">
              <Users />
              <p>Total Patients</p>
              <h2>{patients.length}</h2>
              <small>Registered records</small>
            </div>
            <div className="stat-card">
              <Activity />
              <p>Application Status</p>
              <h2>{health === "Connected" ? "Healthy" : "Offline"}</h2>
            </div>
            <div className="stat-card">
              <Database />
              <p>Database Status</p>
              <h2>{health}</h2>
            </div>
          </section>

          <section className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h3>Patient Age Distribution</h3>
                <p>Registered patients by age group</p>
              </div>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={ageGroups}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="group" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="total" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="panel">
            <div className="panel-heading">
              <div><h3>Recent Patients</h3><p>Latest registered patients</p></div>
              <button className="text-button" onClick={() => setPage("Patients")}>View All</button>
            </div>
            <PatientTable
              patients={[...patients].reverse().slice(0, 5)}
              loading={loading}
              onEdit={openEditForm}
              onDelete={deletePatient}
            />
          </section>
        </>}

        {page === "Patients" && <section className="panel">
          <div className="panel-heading">
            <div><h3>Patient Records</h3><p>Manage patient information</p></div>
            <button className="primary-button" onClick={openAddForm}>
              <UserPlus size={17} /> Add Patient
            </button>
          </div>

          <div className="search-box">
            <Search size={18} />
            <input
              placeholder="Search patient name or email"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <PatientTable
            patients={filtered}
            loading={loading}
            onEdit={openEditForm}
            onDelete={deletePatient}
          />
        </section>}

        {(page === "Add Patient" || page === "Edit Patient") && <section className="panel form-panel">
          <div className="panel-heading">
            <div><h3>{page}</h3><p>Enter patient information</p></div>
            <button className="text-button" onClick={() => setPage("Patients")}><X /></button>
          </div>

          <form onSubmit={savePatient}>
            <label>Patient Full Name</label>
            <input
              required
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              placeholder="Patient name"
            />

            <label>Age</label>
            <input
              required
              type="number"
              min="1"
              max="120"
              value={form.age}
              onChange={e => setForm({ ...form, age: e.target.value })}
              placeholder="Age"
            />

            <label>Email Address</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
            />

            <button className="primary-button submit-button" type="submit">
              {editing ? "Update Patient" : "Register Patient"}
            </button>
          </form>
        </section>}
      </main>
    </div>
  );
}

function PatientTable({ patients, loading, onEdit, onDelete }) {
  if (loading) return <p className="empty-state">Loading...</p>;
  if (!patients.length) return <p className="empty-state">No patient records found.</p>;

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>ID</th><th>Name</th><th>Age</th><th>Email</th><th>Status</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {patients.map(p => (
            <tr key={p.id}>
              <td>#{p.id}</td>
              <td><strong>{p.name}</strong></td>
              <td>{p.age}</td>
              <td>{p.email}</td>
              <td><span className="status-pill">Registered</span></td>
              <td className="actions">
                <button className="edit-button" onClick={() => onEdit(p)} title="Edit">
                  <Pencil size={16} />
                </button>
                <button className="delete-button" onClick={() => onDelete(p.id)} title="Delete">
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;
