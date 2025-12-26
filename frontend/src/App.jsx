import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import keycloak from './keycloak';
import './App.css';

const API_BASE = 'http://localhost:8081';
const KC_BASE = 'http://localhost:8080';
const REALM = 'elearning-realm';

const extractRoles = (claims) => {
  if (!claims) return [];
  const roles = new Set();
  const realmRoles = claims.realm_access?.roles || [];
  realmRoles.forEach(role => roles.add(role));
  const resourceAccess = claims.resource_access || {};
  Object.values(resourceAccess).forEach(access => {
    const clientRoles = access?.roles || [];
    clientRoles.forEach(role => roles.add(role));
  });
  return Array.from(roles);
};

const normalizeRole = role => (role.startsWith('ROLE_') ? role : `ROLE_${role}`);

function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [courses, setCourses] = useState([]);
  const [status, setStatus] = useState(null);
  const [profile, setProfile] = useState(null);
  const [claims, setClaims] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);

  const roles = useMemo(() => extractRoles(claims), [claims]);
  const roleSet = useMemo(
    () => new Set(roles.map(role => normalizeRole(role))),
    [roles]
  );
  const isAdmin = roleSet.has('ROLE_ADMIN');

  const getAuthHeader = () => ({
    headers: { Authorization: `Bearer ${keycloak.token}` },
  });

  const handleError = (error) => {
    if (error?.response?.status === 401) {
      setStatus({ tone: 'error', text: 'Session expired. Redirecting to login.' });
      keycloak.login();
      return;
    }
    if (error?.response?.status === 403) {
      setStatus({ tone: 'error', text: 'Access denied (403).' });
      return;
    }
    if (error?.response) {
      setStatus({ tone: 'error', text: `Error: ${error.response.status}` });
      return;
    }
    setStatus({ tone: 'error', text: 'Network error or backend offline.' });
  };

  const ensureToken = async () => {
    try {
      await keycloak.updateToken(60);
    } catch (error) {
      setStatus({ tone: 'error', text: 'Token refresh failed. Please log in again.' });
      keycloak.login();
      throw error;
    }
  };

  const fetchProfile = async () => {
    const { data } = await axios.get(
      `${KC_BASE}/realms/${REALM}/protocol/openid-connect/userinfo`,
      getAuthHeader()
    );
    setProfile(data);
  };

  const fetchClaims = async () => {
    const { data } = await axios.get(`${API_BASE}/me`, getAuthHeader());
    setClaims(data);
  };

  const fetchCourses = async () => {
    const { data } = await axios.get(`${API_BASE}/courses`, getAuthHeader());
    setCourses(data);
  };

  const refreshCourses = async () => {
    try {
      await ensureToken();
      await fetchCourses();
    } catch (error) {
      handleError(error);
    }
  };

  const loadAll = async () => {
    try {
      await ensureToken();
      await Promise.all([fetchProfile(), fetchClaims(), fetchCourses()]);
      setStatus(null);
    } catch (error) {
      handleError(error);
    }
  };

  useEffect(() => {
    let refreshTimer;
    keycloak
      .init({ onLoad: 'login-required', checkLoginIframe: false, pkceMethod: 'S256' })
      .then((auth) => {
        setAuthenticated(auth);
        setInitialized(true);
        setStatus(null);
        if (!auth) return;
        loadAll();
        refreshTimer = setInterval(() => {
          keycloak.updateToken(60).catch(() => keycloak.login());
        }, 10000);
      })
      .catch((err) => {
        console.error('Keycloak init failed', err);
        setStatus({ tone: 'error', text: 'Authentication failed.' });
        setInitialized(true);
      });

    return () => {
      if (refreshTimer) {
        clearInterval(refreshTimer);
      }
    };
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (editingId) {
      updateCourse();
    } else {
      createCourse();
    }
  };

  const createCourse = async () => {
    try {
      await ensureToken();
      const { data } = await axios.post(
        `${API_BASE}/courses`,
        { title, description },
        getAuthHeader()
      );
      setCourses([...courses, data]);
      setStatus({ tone: 'success', text: 'Course created.' });
      resetForm();
    } catch (error) {
      handleError(error);
    }
  };

  const updateCourse = async () => {
    try {
      await ensureToken();
      const { data } = await axios.put(
        `${API_BASE}/courses/${editingId}`,
        { title, description },
        getAuthHeader()
      );
      setCourses(courses.map(course => (course.id === editingId ? data : course)));
      setStatus({ tone: 'success', text: 'Course updated.' });
      resetForm();
    } catch (error) {
      handleError(error);
    }
  };

  const deleteCourse = async (id) => {
    if (!window.confirm('Delete this course?')) return;
    try {
      await ensureToken();
      await axios.delete(`${API_BASE}/courses/${id}`, getAuthHeader());
      setCourses(courses.filter(course => course.id !== id));
      setStatus({ tone: 'info', text: 'Course removed.' });
    } catch (error) {
      handleError(error);
    }
  };

  const startEdit = (course) => {
    setEditingId(course.id);
    setTitle(course.title);
    setDescription(course.description);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
  };

  const displayName = profile?.given_name || profile?.family_name
    ? `${profile?.given_name || ''} ${profile?.family_name || ''}`.trim()
    : profile?.preferred_username || claims?.preferred_username || 'User';

  if (!initialized) {
    return (
      <div className="page-center">
        <div className="loader-card">
          <div className="spinner" />
          <p>Loading identity provider...</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="page-center">
        <div className="login-card">
          <h1>Access Required</h1>
          <p>Sign in with Keycloak to continue.</p>
          <button className="btn btn-primary" onClick={() => keycloak.login()}>
            Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="orb orb-one" />
      <div className="orb orb-two" />
      <div className="orb orb-three" />

      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">EL</span>
          <div>
            <p className="brand-title">E-Learning Studio</p>
            <p className="brand-subtitle">OAuth2 + OpenID Connect</p>
          </div>
        </div>
        <div className="user-pill">
          <div>
            <p className="user-name">{displayName}</p>
            <p className="user-email">{profile?.email || 'email not available'}</p>
          </div>
          <button className="btn btn-ghost" onClick={() => keycloak.logout()}>
            Logout
          </button>
        </div>
      </header>

      <main className="main-grid">
        <section className="hero">
          <div className="hero-text">
            <p className="eyebrow">Secure learning hub</p>
            <h1>Manage courses with fine-grained access</h1>
            <p className="hero-lead">
              Tokens, roles, and profile data are synced from Keycloak. Students can read.
              Admins can create and manage course content.
            </p>
            <div className="hero-actions">
              <button className="btn btn-primary" onClick={loadAll}>
                Refresh data
              </button>
              <button className="btn btn-outline" onClick={refreshCourses}>
                Reload courses
              </button>
            </div>
            {status && (
              <div className={`status status-${status.tone}`}>
                {status.text}
              </div>
            )}
          </div>
          <div className="hero-card">
            <div className="stat">
              <p className="stat-label">Courses</p>
              <p className="stat-value">{courses.length}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Role</p>
              <p className="stat-value">{isAdmin ? 'ADMIN' : 'STUDENT'}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Realm</p>
              <p className="stat-value">{REALM}</p>
            </div>
            <div className="role-row">
              {roles.length === 0 && <span className="role-chip">NO ROLE</span>}
              {roles.map(role => (
                <span key={role} className="role-chip">
                  {role.replace('ROLE_', '')}
                </span>
              ))}
            </div>
          </div>
        </section>

        {isAdmin && (
          <section className="panel admin-panel">
            <div className="panel-header">
              <h2>{editingId ? 'Edit course' : 'Create course'}</h2>
              <span className="panel-tag">Admin workspace</span>
            </div>
            <form onSubmit={handleSubmit} className="course-form">
              <label className="field">
                <span>Title</span>
                <input
                  type="text"
                  placeholder="Course title"
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Description</span>
                <textarea
                  placeholder="Short description"
                  value={description}
                  onChange={event => setDescription(event.target.value)}
                  rows="4"
                  required
                />
              </label>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingId ? 'Update course' : 'Create course'}
                </button>
                {editingId && (
                  <button type="button" className="btn btn-ghost" onClick={resetForm}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>
        )}

        <section className="panel courses-panel">
          <div className="panel-header">
            <h2>Available courses</h2>
            <button className="btn btn-outline" onClick={refreshCourses}>
              Refresh list
            </button>
          </div>
          <div className="card-grid">
            {courses.length > 0 ? (
              courses.map((course, index) => (
                <article
                  key={course.id}
                  className="course-card"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <div>
                    <h3>{course.title}</h3>
                    <p>{course.description}</p>
                  </div>
                  {isAdmin && (
                    <div className="card-actions">
                      <button className="btn btn-ghost" onClick={() => startEdit(course)}>
                        Edit
                      </button>
                      <button className="btn btn-danger" onClick={() => deleteCourse(course.id)}>
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))
            ) : (
              <div className="empty-state">
                <p>No courses available yet.</p>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
